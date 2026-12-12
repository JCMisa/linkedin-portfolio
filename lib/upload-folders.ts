/** Cloudinary folders the app may upload into (validated server-side). */
export const UPLOAD_FOLDERS = [
  "jcm",
  "jcm/projects",
  "jcm/experiences",
  "jcm/testimonials",
  "jcm/profile",
  "jcm/cover",
  "jcm/resumes", // PDFs only (see signUpload)
] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];
