const Group = require('../models/Group');
const { AppError } = require('../utils/AppError');

/**
 * Load the group from :id and make sure the logged-in user belongs to it.
 * Membership is checked here once, so no group controller can forget it.
 * Sets req.group.
 */
async function isMember(req, res, next) {
  const group = await Group.findById(req.params.id);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }
  if (!group.hasMember(req.user.id)) {
    throw new AppError(403, 'You are not a member of this group');
  }
  req.group = group;
  next();
}

module.exports = isMember;
