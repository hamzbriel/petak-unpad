import { useEffect, useState } from 'react';
import { ApiError } from '../lib/api';
import { Button, Dialog } from './ui';
import './pdf-document-preview.css';

export function PdfDocumentPreview({
  filename,
  loadDocument,
}: {
  filename: string;
  loadDocument: () => Promise<Blob>;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function handleOpen() {
    setOpen(true);
    setLoading(true);
    setError(null);
    setPreviewUrl(null);

    try {
      const documentBlob = await loadDocument();
      setPreviewUrl(URL.createObjectURL(documentBlob));
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 403
        ? 'Anda tidak memiliki akses ke dokumen ini.'
        : cause instanceof ApiError && cause.status === 404
          ? 'Dokumen tidak ditemukan atau akses tidak diizinkan.'
          : 'Pratinjau dokumen gagal dimuat. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    setOpen(false);
    setPreviewUrl(null);
    setError(null);
  }

  return (
    <>
      <Button variant="outline" onClick={() => void handleOpen()} disabled={loading}>
        {loading ? 'Memuat pratinjau...' : 'Lihat pratinjau'}
      </Button>
      <Dialog open={open} onClose={handleClose} title={`Pratinjau: ${filename}`} className="dialog--wide">
        <div className="pdf-preview">
          {loading && <p role="status" aria-live="polite">Memuat dokumen...</p>}
          {error && <div className="pdf-preview__error" role="alert"><p>{error}</p><Button variant="outline" onClick={() => void handleOpen()}>Coba lagi</Button></div>}
          {previewUrl && <iframe className="pdf-preview__frame" src={previewUrl} title={`Pratinjau dokumen ${filename}`} />}
        </div>
      </Dialog>
    </>
  );
}
