const mongoose = require('mongoose');
const { PRIORITIES, REQUIREMENT_STATUSES } = require('../config/constants');

const requirementSchema = new mongoose.Schema(
  {
    requirementId: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Requirement title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, 'Requirement description is required'],
      trim: true,
    },
    acceptanceCriteria: {
      type: String,
      default: '',
      trim: true,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: REQUIREMENT_STATUSES,
      default: 'Draft',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Requirement', requirementSchema);
