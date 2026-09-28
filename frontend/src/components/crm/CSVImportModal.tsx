import React, { useState } from 'react';
import { X, Upload, AlertCircle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { Button } from '../common/Button';
import { MemberImportSummary } from '../../types';

interface CSVImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const CSVImportModal: React.FC<CSVImportModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<MemberImportSummary | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setSummary(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a CSV file to upload.');
      return;
    }

    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('gymcore_access_token');
      const res = await fetch('/api/v1/members/import/csv', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || 'Import failed');
      }

      const resSummary: MemberImportSummary = await res.json();
      setSummary(resSummary);
      if (resSummary.imported_count > 0) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || 'Error uploading CSV');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Import Members CSV</h3>
              <p className="text-xs text-slate-400">Bulk enroll members with duplicate validation</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center gap-2.5 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Import Processed Successfully</span>
            </div>
            <div className="text-slate-300">
              <p>• Total rows read: <strong>{summary.total_processed}</strong></p>
              <p className="text-emerald-400">• New members added: <strong>{summary.imported_count}</strong></p>
              <p className="text-amber-400">• Duplicate rows skipped: <strong>{summary.duplicates_skipped}</strong></p>
            </div>
            {summary.errors.length > 0 && (
              <div className="pt-2 border-t border-slate-800 text-rose-400">
                <span className="font-semibold block mb-1">Warnings:</span>
                <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                  {summary.errors.slice(0, 3).map((e: string, idx: number) => (
                    <li key={idx}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-6 text-center cursor-pointer bg-slate-950/40">
            <FileSpreadsheet className="w-10 h-10 text-slate-500 mx-auto mb-2" />
            <label className="cursor-pointer text-xs font-semibold text-brand-400 hover:text-brand-300">
              <span>Choose CSV file</span>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-slate-500 mt-1">
              {file ? file.name : 'Expected columns: Full Name, Email, Phone, Gender'}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {summary ? 'Done' : 'Cancel'}
            </Button>
            {!summary && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleUpload}
                isLoading={isLoading}
                disabled={!file}
              >
                Upload & Process
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
