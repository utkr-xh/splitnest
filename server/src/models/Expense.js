const mongoose = require('mongoose');

const CATEGORIES = ['food', 'groceries', 'rent', 'utilities', 'travel', 'entertainment', 'other'];
const SPLIT_TYPES = ['equal', 'exact', 'shares'];

const splitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    shares: { type: Number, min: 1 },
  },
  { _id: false },
);

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    description: { type: String, required: true, trim: true, maxlength: 100 },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'amountPaise must be an integer' },
    },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    splitType: { type: String, enum: SPLIT_TYPES, required: true },
    splits: {
      type: [splitSchema],
      validate: {
        // Last line of defence: the stored splits must always add up to the total.
        validator(splits) {
          return splits.reduce((total, split) => total + split.amountPaise, 0) === this.amountPaise;
        },
        message: 'Splits must add up to the total amount',
      },
    },
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

expenseSchema.index({ group: 1, date: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.SPLIT_TYPES = SPLIT_TYPES;
