import { useEffect, useState } from 'react';
import { fetchHealth } from './lib/api';
import type { HealthResponse } from './types/api';

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setError('Backend tidak tersedia'));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">PetaK</h1>
        <p className="text-gray-600 mb-6">
          Sistem Pemesanan Fasilitas Kampus Unpad
        </p>

        <div className="border-t pt-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Status Sistem</h2>
          {error ? (
            <div className="text-red-600 text-sm">{error}</div>
          ) : health ? (
            <div className="text-green-600 text-sm">
              ✓ Backend: {health.status}
            </div>
          ) : (
            <div className="text-gray-400 text-sm">Memeriksa koneksi...</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
