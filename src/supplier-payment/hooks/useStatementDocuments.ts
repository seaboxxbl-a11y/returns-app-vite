import { useEffect, useState } from "react";
import type { StatementDocumentRecord } from "../types/statement";
import { subscribeStatementDocuments } from "../services/statementService";

export function useStatementDocuments() {
  const [documents, setDocuments] = useState<StatementDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeStatementDocuments(
      (rows) => {
        setDocuments(rows);
        setError(null);
        setLoading(false);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  return { documents, loading, error };
}
