const mongoose = require('mongoose');
const { ALL_TASK_STATUSES, PRIORITIES } = require('../config/constants');

const taskSchema = new mongoose.Schema(
  {
    taskCode: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ALL_TASK_STATUSES,
      default: 'Pending',
      index: true,
    },
    workflowType: {
      type: String,
      enum: ['basic', 'development'],
      default: 'basic',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    startDate: {
      type: Date,
    },
    dueDate: {
      type: Date,
      index: true,
    },
    completedAt: {
      type: Date,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    requirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      index: true,
    },
    sprint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      index: true,
    },
    parentTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      index: true,
    },
    qaRequired: {
      type: Boolean,
      default: false,
    },
    qaSignedOff: {
      type: Boolean,
      default: false,
    },
    qaSignedOffBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    qaSignedOffAt: {
      type: Date,
    },
    devCompletedAt: {
      type: Date,
    },
    releaseVersion: {
      type: String,
      default: '',
    },
    estimatedHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    loggedHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    workLogs: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        hours: { type: Number, required: true, min: 0.1 },
        note: { type: String, default: '' },
        loggedAt: { type: Date, default: Date.now },
      },
    ],
    comments: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        text: { type: String, required: true, trim: true },
        mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    blockers: [
      {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '' },
        owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
        resolvedAt: { type: Date },
      },
    ],
    codeBranch: {
      type: String,
      default: '',
      trim: true,
    },
    prLink: {
      type: String,
      default: '',
      trim: true,
    },
    commitLinks: [
      {
        type: String,
        trim: true,
      },
    ],
    dependencies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
    attachments: [
      {
        name: { type: String, required: true },
        url: { type: String, required: true },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    reassignmentHistory: [
      {
        fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, default: '' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
    stageHistory: [
      {
        fromStatus: { type: String },
        toStatus: { type: String, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

taskSchema.index({ title: 'text', description: 'text', taskCode: 'text' });

module.exports = mongoose.model('Task', taskSchema);
