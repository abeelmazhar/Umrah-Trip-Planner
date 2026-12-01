const mongoose = require('mongoose');

const { Schema } = mongoose;

const memberSchema = new Schema({
  // Optional until an imported pilgrim claims the place by joining with the same phone.
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  displayName: { type: String, required: true, trim: true, maxlength: 80 },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  role: { type: String, enum: ['leader', 'assistant', 'member'], default: 'member' },
  source: { type: String, enum: ['app', 'import'], default: 'app' },
  gender: { type: String, enum: ['male', 'female'] },
  bus: { type: String, trim: true, maxlength: 20, default: '' },
  room: { type: String, trim: true, maxlength: 20, default: '' },
  note: { type: String, trim: true, maxlength: 120, default: '' },
  // Random token behind the public lost-card QR code. Kept when an import is claimed.
  cardToken: { type: String, required: true },
  // Off until the member chooses to show Tawaf and Sa'i to the leader.
  shareProgress: { type: Boolean, default: false },
  progress: {
    tawafRounds: Number,
    saiRounds: Number,
    halq: Boolean,
    completedUmrahs: Number,
    updatedAt: Date,
  },
  joinedAt: { type: Date, default: Date.now },
  // Live location: only visible to the group, and only until sharingUntil.
  location: {
    lat: Number,
    lng: Number,
    accuracy: Number,
    updatedAt: Date,
  },
  sharingUntil: { type: Date },
});

const meetingPointSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    place: { type: String, required: true, trim: true, maxlength: 120 },
    time: { type: Date },
    note: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true }
);

const rollCallSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  createdAt: { type: Date, default: Date.now },
  closedAt: Date,
  checks: [
    new Schema(
      {
        memberId: { type: Schema.Types.ObjectId, required: true },
        at: { type: Date, required: true },
        method: { type: String, enum: ['qr', 'manual'], required: true },
        by: { type: Schema.Types.ObjectId, required: true },
      },
      { _id: false }
    ),
  ],
});

const announcementSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 280 },
  createdAt: { type: Date, default: Date.now },
  sentBy: { type: Schema.Types.ObjectId, required: true },
  pushSent: { type: Number, default: 0 },
});

const groupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, unique: true },
    leaderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    leaderPhone: { type: String, trim: true, maxlength: 30, default: '' },
    // The leader's trip: the group's hotel for each day comes from its itinerary.
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip' },
    members: [memberSchema],
    meetingPoints: [meetingPointSchema],
    // Capped in the controller so one busy group cannot grow without limit.
    rollCalls: [rollCallSchema],
    announcements: [announcementSchema],
  },
  { timestamps: true }
);

groupSchema.index({ 'members.userId': 1 });
groupSchema.index({ 'members.cardToken': 1 });

module.exports = mongoose.model('Group', groupSchema);
