const mongoose = require('mongoose');
const { ENVIRONMENTS, TEST_RUN_STATUSES } = require('../config/constants');

const testRunSchema = new mongoose.Schema(
  {
    runCode: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    testCase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCase',
      required: true,
      index: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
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
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    tester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    buildVersion: {
      type: String,
      required: [true, 'Build version is required'],
      trim: true,
      default: 'v1.0.0',
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'QA',
    },
    executedAt: {
      type: Date,
      default: Date.now,
    },
    actualResult: {
      type: String,
      default: '',
      trim: true,
    },
    evidence: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: TEST_RUN_STATUSES,
      required: true,
      default: 'Not Run',
      index: true,
    },
  },
  { timestamps: true }
);

testRunSchema.index({ testCase: 1, task: 1, executedAt: -1 });

module.exports = mongoose.model('TestRun', testRunSchema);
