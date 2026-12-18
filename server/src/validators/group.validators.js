const { z } = require('./common');
const { JOIN_CODE_LENGTH } = require('../utils/joinCode');

const name = z.string().trim().min(2, 'Group name must be at least 2 characters').max(60);
const emoji = z.string().trim().min(1).max(8);

const createGroupSchema = z.object({
  name,
  emoji: emoji.optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter code like INR')
    .optional(),
});

const updateGroupSchema = z
  .object({ name: name.optional(), emoji: emoji.optional() })
  .refine((data) => data.name !== undefined || data.emoji !== undefined, {
    message: 'Provide at least one field to update',
  });

const joinGroupSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .toUpperCase()
    .length(JOIN_CODE_LENGTH, `Join code must be ${JOIN_CODE_LENGTH} characters`),
});

module.exports = { createGroupSchema, updateGroupSchema, joinGroupSchema };
