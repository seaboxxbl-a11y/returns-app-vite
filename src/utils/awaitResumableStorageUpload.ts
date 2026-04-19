import {
  uploadBytesResumable,
  type FullMetadata,
  type StorageReference,
  type UploadMetadata,
} from "firebase/storage";

/**
 * Resumable upload with progress/error logging (avoids silent hangs on large PDFs / tablets).
 * Resolves with snapshot metadata when complete.
 */
export function awaitResumableUpload(
  storageRef: StorageReference,
  data: Blob | Uint8Array | ArrayBuffer,
  metadata?: UploadMetadata
): Promise<FullMetadata> {
  const uploadTask =
    metadata === undefined
      ? uploadBytesResumable(storageRef, data)
      : uploadBytesResumable(storageRef, data, metadata);
  return new Promise((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress =
          snapshot.totalBytes > 0
            ? (snapshot.bytesTransferred / snapshot.totalBytes) * 100
            : 0;
        console.log("UPLOAD PROGRESS:", progress);
      },
      (error) => {
        console.error("UPLOAD ERROR:", error);
        reject(error);
      },
      () => {
        console.log("UPLOAD COMPLETE");
        resolve(uploadTask.snapshot.metadata);
      }
    );
  });
}
