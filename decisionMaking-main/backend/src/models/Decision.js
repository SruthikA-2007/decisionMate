const mongoose = require('mongoose');

const criterionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Criterion key is required'],
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Criterion name is required'],
      trim: true,
      minlength: [1, 'Criterion name cannot be empty'],
      maxlength: [80, 'Criterion name cannot exceed 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [240, 'Criterion description cannot exceed 240 characters'],
    },
    weight: {
      type: Number,
      required: [true, 'Criterion weight is required'],
      min: [0, 'Weight cannot be negative'],
      max: [100, 'Weight cannot exceed 100'],
      default: 25,
    },
    direction: {
      type: String,
      enum: ['benefit', 'cost'],
      default: 'benefit',
    },
    unit: {
      type: String,
      trim: true,
      default: '/10',
      maxlength: 16,
    },
    scaleMin: {
      type: Number,
      default: 1,
    },
    scaleMax: {
      type: Number,
      default: 10,
    },
  },
  { _id: false }
);

const optionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Option key is required'],
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Option name is required'],
      trim: true,
      minlength: [1, 'Option name cannot be empty'],
      maxlength: [80, 'Option name cannot exceed 80 characters'],
    },
    subtitle: {
      type: String,
      trim: true,
      default: '',
      maxlength: 140,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
    advantages: {
      type: [String],
      default: [],
    },
    disadvantages: {
      type: [String],
      default: [],
    },
    scores: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { _id: false }
);

const calculatedResultsSchema = new mongoose.Schema(
  {
    algorithm: {
      type: String,
      default: 'weighted-sum',
    },
    normalizedCriteria: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    rankings: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    insights: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ headline: '', rules: [] }),
    },
    summary: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ ready: false }),
    },
    calculatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const decisionLogSchema = new mongoose.Schema(
  {
    chosenOptionKey: { type: String, default: '' },
    rationale: { type: String, trim: true, default: '', maxlength: 2000 },
    acceptedTradeoffs: { type: String, trim: true, default: '', maxlength: 1000 },
    confidenceLevel: { type: Number, min: 1, max: 5, default: 4 },
    decidedAt: { type: Date, default: null },
    reviewDate: { type: Date, default: null },
    outcomeNotes: { type: String, trim: true, default: '', maxlength: 1000 },
  },
  { _id: false }
);

const decisionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Decision title is required'],
      trim: true,
      minlength: [1, 'Decision title cannot be empty'],
      maxlength: [120, 'Decision title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [600, 'Description cannot exceed 600 characters'],
    },
    problemStatement: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Problem statement cannot exceed 1000 characters'],
    },
    guidedContext: {
      mainGoal: { type: String, trim: true, default: '', maxlength: 500 },
      topFactors: { type: [String], default: [] },
      restrictions: {
        budget: { type: String, trim: true, default: '', maxlength: 300 },
        time: { type: String, trim: true, default: '', maxlength: 300 },
        personal: { type: String, trim: true, default: '', maxlength: 300 },
      },
    },
    category: {
      type: String,
      enum: ['Career', 'Housing', 'Finance', 'Technology', 'Education', 'Lifestyle', 'Business', 'Other'],
      default: 'Other',
    },
    status: {
      type: String,
      enum: {
        values: ['draft', 'evaluating', 'completed', 'decided', 'archived'],
        message: 'Status must be draft, evaluating, completed, decided, or archived',
      },
      default: 'evaluating',
    },
    algorithm: {
      type: String,
      enum: ['wsm', 'topsis', 'wpm'],
      default: 'wsm',
    },
    criteria: {
      type: [criterionSchema],
      default: [],
    },
    options: {
      type: [optionSchema],
      default: [],
    },
    calculatedResults: {
      type: calculatedResultsSchema,
      default: () => ({}),
    },
    decisionLog: {
      type: decisionLogSchema,
      default: () => ({}),
    },
    savedScenarios: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'decisions',
  }
);

module.exports = mongoose.model('Decision', decisionSchema);
