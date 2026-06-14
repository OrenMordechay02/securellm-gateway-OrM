import mongoose, { Schema, Document } from 'mongoose';

export interface AuditEntry extends Document {
  correlationId: string;
  timestamp: Date;
  apiKeyRole: string;
  outcome: 'blocked' | 'redacted' | 'passed' | 'error';
  injectionRules: string[];
  piiTypesFound: string[];
  redactionMap?: Record<string, string>;
  requestHash: string;
  responseHash?: string;
  outputValidationBlocked: boolean;
  outputValidationReason?: string;
  llmModel?: string; // named llmModel to avoid clash with Mongoose Document.model()
}

const AuditSchema = new Schema<AuditEntry>({
  correlationId: { type: String, required: true, index: true },
  timestamp: { type: Date, default: Date.now, index: true },
  apiKeyRole: String,
  outcome: { type: String, enum: ['blocked', 'redacted', 'passed', 'error'] },
  injectionRules: [String],
  piiTypesFound: [String],
  redactionMap: { type: Map, of: String },
  requestHash: String,
  responseHash: String,
  outputValidationBlocked: { type: Boolean, default: false },
  outputValidationReason: String,
  llmModel: String,
});

export const AuditModel = mongoose.model<AuditEntry>('AuditEntry', AuditSchema);
