import { useEffect, useState, type FormEvent, useRef, useCallback } from 'react';
import {
  ScanLine, Upload, X, Plus, Trash2, Pill, Clock, Stethoscope,
  Image as ImageIcon, ChevronDown, ChevronUp, AlertCircle, Camera,
  Loader2, FileText, CheckCircle2, Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, TextArea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ToastContainer, useToasts } from '@/components/ui/Toast';
import { prescriptionImageService, type ApiError } from '@/services/api';
import { formatDate, classNames } from '@/lib/utils';
import type { PrescriptionImage } from '@/types';

interface MedicationEntry {
  name: string;
  dosage: string;
  timing: string;
}

const TIMING_OPTIONS = [
  'Morning (before breakfast)',
  'Morning (after breakfast)',
  'Afternoon',
  'Evening',
  'Night (before sleep)',
  'Twice daily',
  'Three times daily',
  'As needed',
  'With meals',
  'Empty stomach',
];

const emptyMed: MedicationEntry = { name: '', dosage: '', timing: '' };

type OcrStatus = 'idle' | 'scanning' | 'done' | 'error';

export function PrescriptionScanPage() {
  const { toasts, addToast, dismissToast } = useToasts();
  const [images, setImages] = useState<PrescriptionImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<OcrStatus>('idle');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [extractedText, setExtractedText] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [medications, setMedications] = useState<MedicationEntry[]>([{ ...emptyMed }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // List state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<any>(null);

  useEffect(() => {
    fetchImages();
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate().catch(() => {});
      }
    };
  }, []);

  const fetchImages = async () => {
    try {
      const data = await prescriptionImageService.getAll();
      setImages(data);
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to load prescription scans.');
    } finally {
      setLoading(false);
    }
  };

  const runOcr = useCallback(async (file: File) => {
    setOcrStatus('scanning');
    setOcrProgress(0);
    setExtractedText('');
    try {
      const { createWorker } = await import('tesseract.js');
      if (!workerRef.current) {
        workerRef.current = await createWorker('eng');
      }
      const worker = workerRef.current;

      const result = await worker.recognize(file, undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const text = (result?.data?.text || '').trim();
      setExtractedText(text);
      setOcrStatus('done');
      if (text.length === 0) {
        addToast('error', 'No text could be extracted. Please enter the details manually below.');
      } else {
        addToast('success', 'Text extracted from the prescription. Please review it below.');
      }
    } catch {
      setOcrStatus('error');
      addToast('error', 'Unable to scan the image. You can still enter the details manually below.');
    }
  }, [addToast]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast('error', 'Please select an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      addToast('error', 'Image must be under 10 MB.');
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOcrStatus('idle');
    setExtractedText('');
    setDoctorName('');
    setMedications([{ ...emptyMed }]);
    setErrors({});
    runOcr(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setOcrStatus('idle');
      setExtractedText('');
      runOcr(file);
    }
  };

  const addMedication = () => setMedications([...medications, { ...emptyMed }]);
  const removeMedication = (index: number) => setMedications(medications.filter((_, i) => i !== index));
  const updateMedication = (index: number, field: keyof MedicationEntry, value: string) =>
    setMedications(medications.map((m, i) => (i === index ? { ...m, [field]: value } : m)));

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setOcrStatus('idle');
    setOcrProgress(0);
    setExtractedText('');
    setDoctorName('');
    setMedications([{ ...emptyMed }]);
    setErrors({});
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!selectedFile) errs.file = 'Please upload a prescription image.';
    const validMeds = medications.filter((m) => m.name.trim());
    if (validMeds.length === 0) errs.medications = 'Add at least one medication from the prescription.';
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      await prescriptionImageService.upload(
        selectedFile,
        doctorName,
        validMeds,
        extractedText,
      );
      addToast('success', 'Prescription scanned and saved to your health records.');
      setShowUpload(false);
      resetForm();
      fetchImages();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to upload prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (img: PrescriptionImage) => {
    try {
      await prescriptionImageService.delete(img.id, img.image_path);
      addToast('success', 'Prescription scan deleted.');
      setDeleteId(null);
      fetchImages();
    } catch (err) {
      addToast('error', (err as ApiError).error || 'Unable to delete prescription.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-32 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Prescription Scanner</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload a photo of your doctor's handwritten prescription. The system reads the handwriting for you and shows it as readable text.
          </p>
        </div>
        <Button onClick={() => setShowUpload(true)}>
          <Upload className="w-4 h-4 mr-2" />
          Scan Prescription
        </Button>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-teal-50 border border-teal-100">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-teal-100 text-teal-600 flex-shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-teal-900">How it works</p>
          <p className="text-xs text-teal-700 mt-0.5">
            Upload a clear, well-lit photo of your prescription. The system automatically reads the doctor's handwriting and converts it to text you can read. Review the extracted text, fill in the medicine details, and it's saved as a permanent health record alongside the original image.
          </p>
        </div>
      </div>

      {/* Saved prescriptions list */}
      {images.length === 0 ? (
        <Card padding="lg" className="text-center py-12">
          <ScanLine className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No prescription scans yet.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowUpload(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Scan your first prescription
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {images.map((img) => {
            const expanded = expandedId === img.id;
            return (
              <Card key={img.id} padding="md" className="hover:shadow-md transition-shadow overflow-hidden">
                <div className="flex flex-col sm:flex-row gap-4">
                  {/* Thumbnail */}
                  <div className="sm:w-40 sm:flex-shrink-0">
                    <div
                      className="relative w-full h-32 sm:h-28 rounded-lg overflow-hidden border border-slate-200 cursor-pointer group bg-slate-50"
                      onClick={() => window.open(img.image_url, '_blank')}
                    >
                      <img
                        src={img.image_url}
                        alt="Prescription"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center">
                        <ImageIcon className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {img.medications.length} medication{img.medications.length !== 1 ? 's' : ''}
                      </h3>
                      <Badge variant={img.status === 'active' ? 'confirmed' : 'neutral'}>
                        {img.status}
                      </Badge>
                      {img.doctor_name && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Stethoscope className="w-3 h-3" />
                          {img.doctor_name}
                        </span>
                      )}
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(img.created_at)}
                      </span>
                    </div>

                    {/* Extracted text preview */}
                    {img.raw_text && (
                      <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                        <p className="text-xs font-medium text-amber-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          Extracted Text
                        </p>
                        <p className={classNames(
                          'text-xs text-amber-900 whitespace-pre-wrap font-mono',
                          !expanded && 'line-clamp-2',
                        )}>
                          {img.raw_text}
                        </p>
                      </div>
                    )}

                    {/* Medication list */}
                    {expanded && (
                      <div className="mt-2 space-y-1">
                        {img.medications.map((med, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs">
                            <Pill className="w-3 h-3 text-teal-500 flex-shrink-0" />
                            <span className="font-medium text-slate-700">{med.name}</span>
                            <span className="text-slate-500">- {med.dosage}</span>
                            {med.timing && <span className="text-slate-400">({med.timing})</span>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-3 flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedId(expanded ? null : img.id)}
                      >
                        {expanded ? (
                          <><ChevronUp className="w-3.5 h-3.5 mr-1" />Less</>
                        ) : (
                          <><ChevronDown className="w-3.5 h-3.5 mr-1" />More</>
                        )}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => window.open(img.image_url, '_blank')}>
                        <ImageIcon className="w-3.5 h-3.5 mr-1" />
                        View Image
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteId(img.id)}>
                        <Trash2 className="w-3.5 h-3.5 mr-1 text-red-500" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Delete confirmation */}
                {deleteId === img.id && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3">
                    <p className="text-xs text-slate-600 flex-1">Are you sure? This will permanently delete the prescription image and its extracted text.</p>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(img)}>
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Delete
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDeleteId(null)}>Cancel</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40" onClick={() => { setShowUpload(false); resetForm(); }}>
          <Card padding="lg" className="w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 text-teal-600">
                    <ScanLine className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Scan Prescription</h2>
                    <p className="text-xs text-slate-500">Upload a photo — the system reads the handwriting for you</p>
                  </div>
                </div>
                <button onClick={() => { setShowUpload(false); resetForm(); }} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* File upload area or preview */}
                {!previewUrl ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    className={classNames(
                      'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
                      errors.file ? 'border-red-300 bg-red-50' : 'border-slate-300 hover:border-teal-400 hover:bg-teal-50/50',
                    )}
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-slate-100 text-slate-400">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-700">Click to upload or drag and drop</p>
                        <p className="text-xs text-slate-400 mt-1">JPG, PNG, or WebP - up to 10 MB</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Take a clear, well-lit photo of the prescription</span>
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Image preview */}
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={previewUrl} alt="Prescription preview" className="w-full max-h-56 object-contain" />
                      <button
                        type="button"
                        onClick={() => { setSelectedFile(null); setPreviewUrl(null); setOcrStatus('idle'); setExtractedText(''); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/60 text-white hover:bg-slate-900/80 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-3.5 h-3.5 mr-1.5" />
                      Change Image
                    </Button>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />

                    {/* OCR status / extracted text */}
                    {ocrStatus === 'scanning' && (
                      <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
                        <div className="flex items-center gap-3">
                          <Loader2 className="w-5 h-5 text-blue-600 animate-spin flex-shrink-0" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-blue-900">Reading the prescription...</p>
                            <p className="text-xs text-blue-600 mt-0.5">Extracting text from the image — {ocrProgress}%</p>
                          </div>
                        </div>
                        <div className="mt-3 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all duration-300"
                            style={{ width: `${ocrProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {ocrStatus === 'done' && (
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-amber-700" />
                            <p className="text-sm font-medium text-amber-900">Extracted Text — Read What the Doctor Wrote</p>
                          </div>
                          <Badge variant="confirmed">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Scanned
                          </Badge>
                        </div>
                        {extractedText ? (
                          <p className="text-sm text-amber-900 whitespace-pre-wrap font-mono leading-relaxed bg-white/50 rounded-lg p-3 max-h-48 overflow-y-auto">
                            {extractedText}
                          </p>
                        ) : (
                          <p className="text-sm text-amber-700">
            character correctly. Please read the prescription yourself and enter the medicine details below.
          </p>
                        )}
                      </div>
                    )}

                    {ocrStatus === 'error' && (
                      <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-red-900">Scanning failed</p>
                            <p className="text-xs text-red-700 mt-0.5">
                              The system couldn't read the image. Please enter the medicine details manually below — the image will still be saved.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {errors.file && <p className="text-xs text-red-600">{errors.file}</p>}

                {/* Doctor name */}
                {(previewUrl && ocrStatus !== 'scanning') && (
                  <>
                    <Input
                      label="Doctor Name (if visible on prescription)"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="e.g., Dr. Sarah Smith"
                    />

                    {/* Medications */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <label className="text-sm font-medium text-slate-700">Medicine Details</label>
                          <p className="text-xs text-slate-400 mt-0.5">Read the extracted text above and fill in each medicine</p>
                        </div>
                        <Button type="button" variant="ghost" size="sm" onClick={addMedication}>
                          <Plus className="w-3.5 h-3.5 mr-1" />
                          Add
                        </Button>
                      </div>
                      {errors.medications && <p className="text-xs text-red-600 mb-2">{errors.medications}</p>}
                      <div className="space-y-3">
                        {medications.map((med, index) => (
                          <div key={index} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-slate-500">Medicine {index + 1}</span>
                              {medications.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeMedication(index)}
                                  className="text-slate-400 hover:text-red-500 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="space-y-2">
                              <Input
                                placeholder="Medicine name (e.g., Amoxicillin 500mg)"
                                value={med.name}
                                onChange={(e) => updateMedication(index, 'name', e.target.value)}
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Input
                                  placeholder="Dosage (e.g., 1 tablet)"
                                  value={med.dosage}
                                  onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                                />
                                <select
                                  value={med.timing}
                                  onChange={(e) => updateMedication(index, 'timing', e.target.value)}
                                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-400 bg-white"
                                >
                                  <option value="">When to take</option>
                                  {TIMING_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Submit */}
                {previewUrl && ocrStatus !== 'scanning' && (
                  <div className="flex gap-3 pt-2">
                    <Button type="submit" disabled={submitting} fullWidth>
                      {submitting ? 'Saving...' : 'Save to Health Records'}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { setShowUpload(false); resetForm(); }}>
                      Cancel
                    </Button>
                  </div>
                )}
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
