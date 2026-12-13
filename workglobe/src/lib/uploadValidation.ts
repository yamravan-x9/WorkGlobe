export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_RESUME_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);
const ALLOWED_RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx === -1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function validateResumeFile(file: File): FileValidationResult {
  const ext = getExtension(file.name);
  if (!ALLOWED_RESUME_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: 'Only PDF, DOC, or DOCX resume files are accepted.',
    };
  }
  if (file.type && !ALLOWED_RESUME_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: 'Invalid resume file format. Please upload a valid PDF, DOC, or DOCX document.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected file is empty.',
    };
  }
  if (file.size > MAX_RESUME_BYTES) {
    return {
      valid: false,
      error: 'Resume file size exceeds the 5 MB limit.',
    };
  }
  return { valid: true };
}

export function validateImageFile(file: File, label = 'Image'): FileValidationResult {
  const ext = getExtension(file.name);
  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `${label} must be a JPG, PNG, or WEBP file.`,
    };
  }
  if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: `${label} has an unsupported MIME type. Please upload JPG, PNG, or WEBP.`,
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected image file is empty.',
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `${label} file size exceeds the 2 MB limit.`,
    };
  }
  return { valid: true };
}
