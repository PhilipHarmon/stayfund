'use strict';

const { Schema } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  role: { type: String, required: true, enum: ['donor', 'rescuer', 'admin'] },
  passwordHash: { type: String, default: null },
}, { timestamps: true });

module.exports = (db) => db.models.User || db.model('User', userSchema);
