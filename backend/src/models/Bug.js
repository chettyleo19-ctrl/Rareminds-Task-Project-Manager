const mongoose = require('mongoose');
const {
  BUG_SEVERITIES,
  BUG_STATUSES,
  ENVIRONMENTS,
  PRIORITIES,
} = require('../config/constants');

const bugSchema = new mongoose.Schema(
  {
    bugId: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Bug summary is required'],
      trim: true,
      maxlength: 220,
    },
    reproductionSteps: {
      type: String,
      required: [true, 'Reproduction steps are required'],
      trim: true,
    },
    expectedResult: {
      type: String,
      required: [true, 'Expected result is required'],
      trim: true,
    },
    actualResult: {
      type: String,
      required: [true, 'Actual result is required'],
      trim: true,
    },
    severity: {
      type: String,
      enum: BUG_SEVERITIES,
      default: 'Major',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'High',
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'QA',
    },
    status: {
      type: String,
      enum: BUG_STATUSES,
      default: 'Open',
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    sprint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      index: true,
    },
    requirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      index: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      index: true,
    },
    testCase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCase',
    },
    testRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestRun',
    },
    assignedDeveloper: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    evidence: {
      type: String,
      default: '',
      trim: true,
    },
    fixNotes: {
      type: String,
      default: '',
      trim: true,
    },
    prLink: {
      type: String,
      default: '',
      trim: true,
    },
    history: [
      {
        status: { type: String, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        note: { type: String, default: '' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bug', bugSchema);
