const Task = require('../models/Task');
const User = require('../models/User');
const Counter = require('../models/Counter');
const ActivityLog = require('../models/ActivityLog');
const {
  MANAGER_ROLES,
  ROLES,
  BASIC_TASK_STATUSES,
  DEV_TASK_STATUSES,
  DEV_TRANSITIONS,
} = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logActivity, notifyUser, emitRealtimeEvent } = require('../services/activityService');
const { validateTaskDoneGate } = require('../services/qaRuleService');

const populateTask = (query) =>
  query
    .populate('assignee', 'name email role avatarColor')
    .populate('createdBy', 'name email role avatarColor')
    .populate('project', 'projectCode name')
    .populate('requirement', 'requirementId title status')
    .populate('sprint', 'sprintId name state startDate endDate')
    .populate('parentTask', 'taskCode title status')
    .populate('dependencies', 'taskCode title status')
    .populate('qaSignedOffBy', 'name email role');

const generateTaskCode = async () => {
  const seq = await Counter.getNextSequence('taskCode');
  return `TASK-${String(seq).padStart(3, '0')}`;
};

const listTasks = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    priority,
    assignee,
    createdBy,
    project,
    sprint,
    requirement,
    qaRequired,
    overdue,
    view,
    parentOnly,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const filter = {};

  // Strict RBAC enforcement for standard User role
  if (req.user.role === ROLES.USER) {
    filter.assignee = req.user._id;
  } else {
    if (view === 'assigned') {
      filter.assignee = req.user._id;
    } else if (view === 'created') {
      filter.createdBy = req.user._id;
    } else if (view === 'unassigned') {
      filter.assignee = null;
    }
    if (assignee) filter.assignee = assignee === 'me' ? req.user._id : assignee;
    if (createdBy) filter.createdBy = createdBy === 'me' ? req.user._id : createdBy;
  }

  if (status) {
    const statuses = String(status).split(',').map((s) => s.trim());
    filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }
  if (priority) {
    const priorities = String(priority).split(',').map((p) => p.trim());
    filter.priority = priorities.length > 1 ? { $in: priorities } : priorities[0];
  }
  if (project) filter.project = project;
  if (sprint) {
    filter.sprint = sprint === 'backlog' ? null : sprint;
  }
  if (requirement) filter.requirement = requirement;
  if (qaRequired === 'true') filter.qaRequired = true;
  if (qaRequired === 'false') filter.qaRequired = false;
  if (parentOnly === 'true') filter.parentTask = null;

  if (overdue === 'true') {
    filter.dueDate = { $lt: new Date() };
    filter.status = { $nin: ['Completed', 'Done'] };
  }

  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { taskCode: rx }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const allowedSortFields = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'status', 'taskCode'];
  const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const [tasks, total] = await Promise.all([
    populateTask(
      Task.find(filter)
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(limitNum)
    ),
    Task.countDocuments(filter),
  ]);

  res.json({
    tasks,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await populateTask(
    Task.findById(req.params.id)
      .populate('comments.user', 'name email role avatarColor')
      .populate('workLogs.user', 'name email role')
      .populate('blockers.owner', 'name email role')
      .populate('blockers.createdBy', 'name email role')
      .populate('reassignmentHistory.fromUser', 'name email')
      .populate('reassignmentHistory.toUser', 'name email')
      .populate('reassignmentHistory.changedBy', 'name email')
      .populate('stageHistory.changedBy', 'name email role')
  );

  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  // Standard User can only inspect their own assigned task
  if (
    req.user.role === ROLES.USER &&
    (!task.assignee || task.assignee._id.toString() !== req.user._id.toString())
  ) {
    throw new AppError('Forbidden: You can only view tasks assigned to you.', 403);
  }

  const [subtasks, activityLogs] = await Promise.all([
    populateTask(Task.find({ parentTask: task._id }).sort({ createdAt: 1 })),
    ActivityLog.find({ task: task._id }).sort({ createdAt: -1 }).limit(50),
  ]);

  res.json({ task, subtasks, activityLogs });
});

const createTask = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can create tasks.', 403);
  }

  const {
    taskCode,
    title,
    description,
    assignee,
    status,
    workflowType,
    priority,
    startDate,
    dueDate,
    project,
    requirement,
    sprint,
    parentTask,
    qaRequired,
    estimatedHours,
    codeBranch,
    dependencies,
  } = req.body;

  let assigneeUser = null;
  if (assignee) {
    assigneeUser = await User.findById(assignee);
    if (!assigneeUser) throw new AppError('Assigned user not found.', 404);
  }

  const resolvedWorkflowType =
    workflowType || (sprint || requirement || qaRequired ? 'development' : 'basic');

  const defaultStatus = resolvedWorkflowType === 'development' ? 'To Do' : 'Pending';
  const resolvedStatus = status || defaultStatus;

  const code = taskCode && taskCode.trim() ? taskCode.trim().toUpperCase() : await generateTaskCode();

  const task = await Task.create({
    taskCode: code,
    title,
    description: description || '',
    assignee: assignee || undefined,
    createdBy: req.user._id,
    status: resolvedStatus,
    workflowType: resolvedWorkflowType,
    priority: priority || 'Medium',
    startDate: startDate || undefined,
    dueDate: dueDate || undefined,
    project: project || undefined,
    requirement: requirement || undefined,
    sprint: sprint || undefined,
    parentTask: parentTask || null,
    qaRequired: Boolean(qaRequired),
    estimatedHours: Number(estimatedHours) || 0,
    codeBranch: codeBranch || '',
    dependencies: Array.isArray(dependencies) ? dependencies : [],
    stageHistory: [
      {
        fromStatus: null,
        toStatus: resolvedStatus,
        changedBy: req.user._id,
      },
    ],
  });

  await logActivity({
    actor: req.user,
    action: 'TASK_CREATED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} created task ${task.taskCode}: "${task.title}"`,
    changes: [{ field: 'status', from: null, to: task.status }],
  });

  if (assigneeUser) {
    await logActivity({
      actor: req.user,
      action: 'TASK_ASSIGNED',
      entityType: 'Task',
      entityId: task._id,
      entityCode: task.taskCode,
      task: task._id,
      summary: `${req.user.name} assigned ${task.taskCode} to ${assigneeUser.name}`,
      changes: [{ field: 'assignee', from: null, to: assigneeUser.name }],
    });

    await notifyUser({
      recipientId: assigneeUser._id,
      actorId: req.user._id,
      type: 'assignment',
      title: `New Task Assigned: ${task.taskCode}`,
      message: `${req.user.name} assigned "${task.title}" to you.`,
      link: `/tasks/${task._id}`,
    });
  }

  const populated = await populateTask(Task.findById(task._id));
  emitRealtimeEvent('task:created', populated);

  res.status(201).json({
    message: 'Task created successfully',
    task: populated,
  });
});

const updateTask = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can edit task details.', 403);
  }

  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  const editableFields = [
    'title',
    'description',
    'priority',
    'startDate',
    'dueDate',
    'project',
    'requirement',
    'sprint',
    'parentTask',
    'qaRequired',
    'estimatedHours',
    'workflowType',
    'codeBranch',
    'prLink',
    'dependencies',
    'releaseVersion',
  ];

  const changes = [];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      const prevVal = task[field] ? String(task[field]) : '';
      const nextVal = req.body[field] !== null ? String(req.body[field]) : '';
      if (prevVal !== nextVal) {
        changes.push({ field, from: task[field], to: req.body[field] });
      }
      task[field] = req.body[field] === '' && ['project', 'requirement', 'sprint', 'parentTask'].includes(field)
        ? undefined
        : req.body[field];
    }
  }

  // Handle reassignment tracking
  if (req.body.assignee !== undefined) {
    const newAssigneeId = req.body.assignee || null;
    const oldAssigneeId = task.assignee ? task.assignee.toString() : null;
    if (String(newAssigneeId) !== String(oldAssigneeId)) {
      let newUser = null;
      if (newAssigneeId) {
        newUser = await User.findById(newAssigneeId);
        if (!newUser) throw new AppError('New assignee user not found.', 404);
      }
      const oldUser = oldAssigneeId ? await User.findById(oldAssigneeId) : null;

      task.reassignmentHistory.push({
        fromUser: oldAssigneeId,
        toUser: newAssigneeId,
        changedBy: req.user._id,
        reason: req.body.reassignmentReason || '',
      });
      task.assignee = newAssigneeId || undefined;

      await logActivity({
        actor: req.user,
        action: 'TASK_ASSIGNED',
        entityType: 'Task',
        entityId: task._id,
        entityCode: task.taskCode,
        task: task._id,
        summary: `${req.user.name} reassigned ${task.taskCode} from ${oldUser?.name || 'Unassigned'} to ${newUser?.name || 'Unassigned'}`,
        changes: [{ field: 'assignee', from: oldUser?.name || null, to: newUser?.name || null }],
      });

      if (newUser) {
        await notifyUser({
          recipientId: newUser._id,
          actorId: req.user._id,
          type: 'assignment',
          title: `Task Assigned: ${task.taskCode}`,
          message: `${req.user.name} assigned "${task.title}" to you.`,
          link: `/tasks/${task._id}`,
        });
      }
    }
  }

  // Handle status change if passed in edit modal
  if (req.body.status !== undefined && req.body.status !== task.status) {
    const nextStatus = req.body.status;
    if (['Done', 'Completed'].includes(nextStatus)) {
      const gate = await validateTaskDoneGate(task);
      if (!gate.allowed) {
        throw new AppError(gate.reasons.join(' '), 400, { reasons: gate.reasons });
      }
      task.completedAt = new Date();
    }
    if (nextStatus === 'Ready for QA') {
      task.devCompletedAt = new Date();
    }
    const prevStatus = task.status;
    task.status = nextStatus;
    task.stageHistory.push({
      fromStatus: prevStatus,
      toStatus: nextStatus,
      changedBy: req.user._id,
    });
    changes.push({ field: 'status', from: prevStatus, to: nextStatus });
  }

  await task.save();

  if (changes.length > 0) {
    await logActivity({
      actor: req.user,
      action: 'TASK_UPDATED',
      entityType: 'Task',
      entityId: task._id,
      entityCode: task.taskCode,
      task: task._id,
      summary: `${req.user.name} updated ${task.taskCode} (${changes.map((c) => c.field).join(', ')})`,
      changes,
    });
  }

  const populated = await populateTask(Task.findById(task._id));
  emitRealtimeEvent('task:updated', populated);

  res.json({
    message: 'Task updated successfully',
    task: populated,
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  const isManager = MANAGER_ROLES.includes(req.user.role);
  const isAssignee = task.assignee && task.assignee.toString() === req.user._id.toString();
  const isQA = req.user.role === ROLES.QA_TESTER;

  // Enforce RBAC for status updates
  if (req.user.role === ROLES.USER) {
    if (!isAssignee) {
      throw new AppError('Forbidden: You can only update the status of your own assigned tasks.', 403);
    }
  } else if (req.user.role === ROLES.DEVELOPER) {
    if (!isAssignee && !isManager) {
      throw new AppError('Forbidden: Developers can only update status of tasks assigned to them.', 403);
    }
  } else if (isQA) {
    if (!['Rework', 'Done', 'Ready for QA'].includes(status)) {
      throw new AppError('Forbidden: QA Testers can only move tasks to Rework or Done after verification.', 403);
    }
  } else if (!isManager) {
    throw new AppError('Forbidden: You do not have permission to update this task status.', 403);
  }

  const prevStatus = task.status;
  if (prevStatus === status) {
    const populatedSame = await populateTask(Task.findById(task._id));
    return res.json({ message: 'Task status unchanged', task: populatedSame });
  }

  // Validate transition for strict development workflow tasks when non-manager moves stage
  if (
    task.workflowType === 'development' &&
    !isManager &&
    DEV_TASK_STATUSES.includes(prevStatus) &&
    DEV_TASK_STATUSES.includes(status)
  ) {
    const allowedNext = DEV_TRANSITIONS[prevStatus] || [];
    if (!allowedNext.includes(status)) {
      throw new AppError(
        `Invalid workflow transition from '${prevStatus}' to '${status}'. Allowed: ${allowedNext.join(', ')}`,
        400
      );
    }
  }

  // Validate QA Gate & Dependencies before Done/Completed
  if (['Done', 'Completed'].includes(status)) {
    const gate = await validateTaskDoneGate(task);
    if (!gate.allowed) {
      throw new AppError(gate.reasons.join(' '), 400, { reasons: gate.reasons });
    }
    task.completedAt = new Date();
  } else {
    task.completedAt = undefined;
  }

  if (status === 'Ready for QA') {
    task.devCompletedAt = new Date();
    // Reset prior signoff if sent back into QA cycle
    if (prevStatus === 'Rework') {
      task.qaSignedOff = false;
    }
  }

  task.status = status;
  task.stageHistory.push({
    fromStatus: prevStatus,
    toStatus: status,
    changedBy: req.user._id,
  });

  if (note && note.trim()) {
    task.comments.push({
      user: req.user._id,
      text: `[Status -> ${status}] ${note.trim()}`,
    });
  }

  await task.save();

  await logActivity({
    actor: req.user,
    action: 'TASK_STATUS_CHANGED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} changed ${task.taskCode} status from "${prevStatus}" to "${status}"`,
    changes: [{ field: 'status', from: prevStatus, to: status }],
  });

  if (task.createdBy && task.createdBy.toString() !== req.user._id.toString()) {
    await notifyUser({
      recipientId: task.createdBy,
      actorId: req.user._id,
      type: 'status',
      title: `Task Updated: ${task.taskCode}`,
      message: `${req.user.name} moved "${task.title}" to ${status}.`,
      link: `/tasks/${task._id}`,
    });
  }

  const populated = await populateTask(Task.findById(task._id));
  emitRealtimeEvent('task:updated', populated);

  res.json({
    message: 'Task status updated successfully',
    task: populated,
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can delete tasks.', 403);
  }

  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  await Task.deleteOne({ _id: task._id });

  await logActivity({
    actor: req.user,
    action: 'TASK_DELETED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} deleted task ${task.taskCode}: "${task.title}"`,
  });

  emitRealtimeEvent('task:deleted', { _id: task._id, taskCode: task.taskCode });

  res.json({ message: 'Task deleted successfully' });
});

const addComment = asyncHandler(async (req, res) => {
  const { text } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  if (
    req.user.role === ROLES.USER &&
    (!task.assignee || task.assignee.toString() !== req.user._id.toString())
  ) {
    throw new AppError('Forbidden: You can only comment on tasks assigned to you.', 403);
  }

  // Resolve @mentions by matching email prefix or first name
  const mentionMatches = [...String(text).matchAll(/@([a-zA-Z0-9._-]+)/g)].map((m) =>
    m[1].toLowerCase()
  );
  let mentionedUsers = [];
  if (mentionMatches.length > 0) {
    const allUsers = await User.find({ isActive: true }).select('_id name email');
    mentionedUsers = allUsers.filter((u) => {
      const first = u.name.split(' ')[0].toLowerCase();
      const emailPrefix = u.email.split('@')[0].toLowerCase();
      return mentionMatches.includes(first) || mentionMatches.includes(emailPrefix);
    });
  }

  task.comments.push({
    user: req.user._id,
    text: text.trim(),
    mentions: mentionedUsers.map((u) => u._id),
  });
  await task.save();

  await logActivity({
    actor: req.user,
    action: 'COMMENT_ADDED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} commented on ${task.taskCode}`,
  });

  for (const mu of mentionedUsers) {
    if (mu._id.toString() !== req.user._id.toString()) {
      await notifyUser({
        recipientId: mu._id,
        actorId: req.user._id,
        type: 'mention',
        title: `Mentioned in ${task.taskCode}`,
        message: `${req.user.name} mentioned you: "${text.slice(0, 80)}"`,
        link: `/tasks/${task._id}`,
      });
    }
  }

  const populated = await populateTask(
    Task.findById(task._id).populate('comments.user', 'name email role avatarColor')
  );
  emitRealtimeEvent('task:updated', populated);
  res.status(201).json({ message: 'Comment added', task: populated });
});

const addWorkLog = asyncHandler(async (req, res) => {
  const { hours, note } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  const numericHours = Number(hours);
  if (!numericHours || numericHours <= 0) {
    throw new AppError('Logged hours must be greater than 0.', 400);
  }

  task.workLogs.push({
    user: req.user._id,
    hours: numericHours,
    note: note || '',
  });
  task.loggedHours = Number((task.loggedHours + numericHours).toFixed(2));
  await task.save();

  await logActivity({
    actor: req.user,
    action: 'WORKLOG_ADDED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} logged ${numericHours}h on ${task.taskCode}`,
  });

  const populated = await populateTask(
    Task.findById(task._id).populate('workLogs.user', 'name email role')
  );
  emitRealtimeEvent('task:updated', populated);
  res.status(201).json({ message: 'Work hours logged', task: populated });
});

const addBlocker = asyncHandler(async (req, res) => {
  const { title, description, owner } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  task.blockers.push({
    title,
    description: description || '',
    owner: owner || req.user._id,
    status: 'Open',
    createdBy: req.user._id,
  });
  await task.save();

  await logActivity({
    actor: req.user,
    action: 'BLOCKER_ADDED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} flagged blocker "${title}" on ${task.taskCode}`,
  });

  if (owner && owner !== req.user._id.toString()) {
    await notifyUser({
      recipientId: owner,
      actorId: req.user._id,
      type: 'blocker',
      title: `Blocker Assigned: ${task.taskCode}`,
      message: `${req.user.name} assigned blocker "${title}" to you.`,
      link: `/tasks/${task._id}`,
    });
  }

  const populated = await populateTask(
    Task.findById(task._id).populate('blockers.owner', 'name email role')
  );
  emitRealtimeEvent('task:updated', populated);
  res.status(201).json({ message: 'Blocker added', task: populated });
});

const resolveBlocker = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  const blocker = task.blockers.id(req.params.blockerId);
  if (!blocker) throw new AppError('Blocker not found.', 404);

  blocker.status = 'Resolved';
  blocker.resolvedAt = new Date();
  await task.save();

  await logActivity({
    actor: req.user,
    action: 'BLOCKER_RESOLVED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} resolved blocker "${blocker.title}" on ${task.taskCode}`,
  });

  const populated = await populateTask(
    Task.findById(task._id).populate('blockers.owner', 'name email role')
  );
  emitRealtimeEvent('task:updated', populated);
  res.json({ message: 'Blocker resolved', task: populated });
});

const updateDevLinks = asyncHandler(async (req, res) => {
  const { codeBranch, prLink, commitLink } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  const isManager = MANAGER_ROLES.includes(req.user.role);
  const isAssignee = task.assignee && task.assignee.toString() === req.user._id.toString();
  if (!isManager && !isAssignee) {
    throw new AppError('Forbidden: Only assignee or Manager can update branch/PR links.', 403);
  }

  if (codeBranch !== undefined) task.codeBranch = codeBranch;
  if (prLink !== undefined) task.prLink = prLink;
  if (commitLink && commitLink.trim()) {
    task.commitLinks.push(commitLink.trim());
  }
  await task.save();

  await logActivity({
    actor: req.user,
    action: 'DEV_LINKS_UPDATED',
    entityType: 'Task',
    entityId: task._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} updated repository/PR links on ${task.taskCode}`,
  });

  const populated = await populateTask(Task.findById(task._id));
  emitRealtimeEvent('task:updated', populated);
  res.json({ message: 'Development links updated', task: populated });
});

const addAttachment = asyncHandler(async (req, res) => {
  const { name, url } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404);

  task.attachments.push({ name, url, uploadedBy: req.user._id });
  await task.save();

  const populated = await populateTask(Task.findById(task._id));
  res.status(201).json({ message: 'Attachment added', task: populated });
});

const exportTasksCsv = asyncHandler(async (req, res) => {
  const filter = req.user.role === ROLES.USER ? { assignee: req.user._id } : {};
  const tasks = await populateTask(Task.find(filter).sort({ createdAt: -1 }));

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'TaskCode',
    'Title',
    'Status',
    'Priority',
    'Assignee',
    'CreatedBy',
    'Project',
    'Sprint',
    'Requirement',
    'QARequired',
    'QASignedOff',
    'EstimatedHours',
    'LoggedHours',
    'DueDate',
  ];

  const rows = tasks.map((t) =>
    [
      t.taskCode,
      t.title,
      t.status,
      t.priority,
      t.assignee?.name || 'Unassigned',
      t.createdBy?.name || '',
      t.project?.name || '',
      t.sprint?.sprintId || '',
      t.requirement?.requirementId || '',
      t.qaRequired ? 'Yes' : 'No',
      t.qaSignedOff ? 'Yes' : 'No',
      t.estimatedHours || 0,
      t.loggedHours || 0,
      t.dueDate ? new Date(t.dueDate).toISOString().split('T')[0] : '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="tasks-export.csv"');
  res.send(csv);
});

module.exports = {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
  addComment,
  addWorkLog,
  addBlocker,
  resolveBlocker,
  updateDevLinks,
  addAttachment,
  exportTasksCsv,
  BASIC_TASK_STATUSES,
};
