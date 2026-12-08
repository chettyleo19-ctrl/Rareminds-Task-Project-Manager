const mongoose = require('mongoose');
const { SPRINT_STATES } = require('../config/constants');

const sprintSchema = new mongoose.Schema(
  {
    sprintId: {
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
    name: {
      type: String,
      required: [true, 'Sprint name is required'],
      trim: true,
    },
    goal: {
      type: String,
      default: '',
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    state: {
      type: String,
      enum: SPRINT_STATES,
      default: 'Planned',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    closedAt: {
      type: Date,
    },
    carriedOverFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sprint', sprintSchema);
