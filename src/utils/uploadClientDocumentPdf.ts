import { ref, getDownloadURL } from "firebase/storage";
import { awaitResumableUpload } from "./awaitResumableStorageUpload";
import { doc, updateDoc } from "firebase/firestore";
import { db, storage } from "../firebase/firebaseConfig";
import { buildStoragePathWithYyyyMmDd } from "./clientDocumentPdfBuilders";

type CollectionName = "payments" | "returns";

/**
 * Uploads a generated PDF to Storage and saves `fileUrl` + `filePath` on the Firestore doc
 * (for `sendDocumentToClient` and similar). Skips offline-only rows (no real document id).
 */
export async function uploadClientDocumentPdf(
  collection: CollectionName,
  firestoreDocId: string | undefined,
  pdfBlob: Blob
): Promise<void> {
  if (!firestoreDocId || firestoreDocId.startsWith("offline-")) {
    return;
  }
  const path = buildStoragePathWithYyyyMmDd(
    collection,
    firestoreDocId,
    "receipt.pdf"
  );
  const storageRef = ref(storage, path);
  await awaitResumableUpload(storageRef, pdfBlob, {
    contentType: "application/pdf",
  });
  const fileUrl = await getDownloadURL(storageRef);
  await updateDoc(doc(db, collection, firestoreDocId), {
    fileUrl,
    filePath: storageRef.fullPath,
  });
}
