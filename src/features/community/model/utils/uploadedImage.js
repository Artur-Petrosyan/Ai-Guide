// Only images uploaded to a lesson (/api/images/<id>: the server checks them and strips their metadata). An image
// from anywhere else is never loaded — it would tell another site who reads the lesson.
const UPLOADED = /^\/api\/images\/[A-Za-z0-9_-]{22}$/;

export const isUploadedImage = (src) => UPLOADED.test(src || "");
