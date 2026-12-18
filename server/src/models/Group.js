const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    emoji: { type: String, default: '👥', maxlength: 8 },
    currency: { type: String, default: 'INR', uppercase: true, minlength: 3, maxlength: 3 },
    joinCode: { type: String, required: true, unique: true, uppercase: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

/** @param {string|import('mongoose').Types.ObjectId} userId */
groupSchema.methods.hasMember = function hasMember(userId) {
  return this.members.some((member) => String(member._id || member) === String(userId));
};

module.exports = mongoose.model('Group', groupSchema);
