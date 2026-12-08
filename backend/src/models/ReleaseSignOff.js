const mongoose = require('mongoose');
const { ENVIRONMENTS } = require('../config/constants');

const releaseSignOffSchema = new mongoose.Schema(
  {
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
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      index: true,
    },
    releaseVersion: {
      type: String,
      required: [true, 'Release version is required'],
      trim: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
      default: 'QA',
    },
    status: {
      type: String,
      enum: ['Pending', 'QA Passed / Signed Off', 'Rejected'],
      default: 'QA Passed / Signed Off',
    },
    signedOffBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    signedOffAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    checklistSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ReleaseSignOff', releaseSignOffSchema);
