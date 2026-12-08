const mongoose = require('mongoose');
const { PRIORITIES } = require('../config/constants');

const testCaseSchema = new mongoose.Schema(
  {
    testCaseId: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    requirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: [true, 'Requirement is required for a test case'],
      index: true,
    },
    linkedTasks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
    title: {
      type: String,
      required: [true, 'Test case title/scenario is required'],
      trim: true,
    },
    scenario: {
      type: String,
      required: [true, 'Test scenario is required'],
      trim: true,
    },
    preconditions: {
      type: String,
      default: '',
      trim: true,
    },
    steps: [
      {
        type: String,
        trim: true,
      },
    ],
    testData: {
      type: String,
      default: '',
      trim: true,
    },
    expectedResult: {
      type: String,
      required: [true, 'Expected result is required'],
      trim: true,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    isReusable: {
      type: Boolean,
      default: true,
    },
    isRegression: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TestCase', testCaseSchema);
