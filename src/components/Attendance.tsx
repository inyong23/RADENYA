import { useState, useEffect, useRef } from 'react';
import { UserProfile, AttendanceRecord } from '../types';
import { getAttendance, addAttendance } from '../lib/db';
import { motion } from 'motion/react';
import { Camera, ClipboardCheck, History, CheckCircle2, UserX } from 'lucide-react';

interface AttendanceProps {
  user: UserProfile;
}

export function Attendance({ user }: AttendanceProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [, setLoading] = useState(true);
  const [mode, setMode] = useState<'view' | 'present' | 'absent'>('view');
  const [absentReason, setAbsentReason] = useState<'SICK' | 'OTHER'>('SICK');
  const [customReason, setCustomReason] = useState('');
  
  // Camera state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    loadRecords();
    return () => stopCamera();
  }, [user.uid]);

  const loadRecords = async () => {
    const data = await getAttendance();
    // If owner or manager, can view all (or keep it all for simple offline structure) 
    // In this app structure, we might want to let owner/manager see all, and others see their own.
    if (user.role === 'owner' || user.role === 'manager') {
      setRecords(data);
    } else {
      setRecords(data.filter(r => r.userId === user.uid));
    }
    setLoading(false);
  };

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (e) {
      console.error(e);
      alert('Camera access denied or unavailable.');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.8);
        setPhoto(dataUrl);
        stopCamera();
      }
    }
  };

  const handleRetake = () => {
    setPhoto(null);
    startCamera();
  };

  const submitPresent = async () => {
    if (!photo) return;
    await addAttendance({
      userId: user.uid,
      username: user.username,
      role: user.role,
      status: 'PRESENT',
      photoDataUrl: photo
    });
    setMode('view');
    setPhoto(null);
    loadRecords();
  };

  const submitAbsent = async () => {
    if (absentReason === 'OTHER' && !customReason.trim()) {
      alert('Please provide a reason');
      return;
    }
    await addAttendance({
      userId: user.uid,
      username: user.username,
      role: user.role,
      status: absentReason,
      reason: absentReason === 'OTHER' ? customReason : 'SICK'
    });
    setMode('view');
    setCustomReason('');
    loadRecords();
  };

  const todayRecord = records.find(r => 
    r.userId === user.uid && 
    new Date(r.timestamp).toDateString() === new Date().toDateString()
  );

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-5xl mx-auto h-[calc(100vh-6rem)] overflow-y-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-display font-bold text-white mb-2 tracking-tight">Attendance</h1>
          <p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest">Verify operational presence</p>
        </div>
        <div className="text-right">
          <p className="text-white font-mono text-lg">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
          <p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest">{new Date().toLocaleDateString()}</p>
        </div>
      </div>

      {mode === 'view' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-6">
            <div className="bg-white/10 backdrop-blur-3xl p-8 rounded-[2rem] border border-white/20 shadow-[0_16px_40px_0_rgba(0,0,0,0.4)] text-center">
              <div className="w-20 h-20 bg-brand-accent/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <ClipboardCheck className="w-10 h-10 text-brand-accent" />
              </div>
              <h2 className="text-xl font-bold text-white mb-1">{user.displayName}</h2>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-widest mb-6">{user.role}</p>

              {todayRecord ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl flex items-center gap-3 justify-center text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-bold uppercase tracking-widest text-xs">Logged: {todayRecord.status}</span>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => { setMode('present'); startCamera(); }}
                    className="w-full py-4 bg-brand-accent hover:bg-emerald-400 text-black rounded-xl font-bold uppercase tracking-widest text-[10px] transition-all"
                  >
                    Check In (Present)
                  </button>
                  <button
                    onClick={() => setMode('absent')}
                    className="w-full py-4 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-[10px] transition-all border border-white/5"
                  >
                    Report Absence
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="bg-white/10 backdrop-blur-3xl rounded-[2rem] border border-white/20 shadow-[0_16px_40px_0_rgba(0,0,0,0.5)] overflow-hidden h-full flex flex-col">
              <div className="p-6 border-b border-white/20 flex items-center gap-3 bg-black/30">
                <History className="w-5 h-5 text-brand-accent" />
                <h3 className="text-white font-bold tracking-widest uppercase text-xs font-mono">Attendance History</h3>
              </div>
              <div className="p-6 flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="pb-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Date</th>
                      <th className="pb-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">User</th>
                      <th className="pb-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
                      <th className="pb-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map(record => (
                      <tr key={record.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="py-4">
                          <p className="text-white text-sm">{new Date(record.timestamp).toLocaleDateString()}</p>
                          <p className="text-slate-500 text-[10px] font-mono">{new Date(record.timestamp).toLocaleTimeString()}</p>
                        </td>
                        <td className="py-4">
                          <p className="text-white text-sm">{record.username}</p>
                          <p className="text-slate-500 text-[10px] font-mono uppercase">{record.role}</p>
                        </td>
                        <td className="py-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                            record.status === 'PRESENT' ? 'bg-emerald-500/20 text-emerald-400' :
                            record.status === 'SICK' ? 'bg-orange-500/20 text-orange-400' :
                            'bg-blue-500/20 text-blue-400'
                          }`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="py-4">
                          {record.status === 'PRESENT' && record.photoDataUrl && (
                            <img src={record.photoDataUrl} alt="Selfie" className="w-10 h-10 rounded-lg object-cover cursor-pointer hover:scale-150 transition-transform origin-left" />
                          )}
                          {record.status !== 'PRESENT' && record.reason && (
                            <p className="text-slate-300 text-xs italic">"{record.reason}"</p>
                          )}
                        </td>
                      </tr>
                    ))}
                    {records.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500 text-sm">No attendance records found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'present' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto bg-white/10 backdrop-blur-3xl p-10 rounded-[2rem] border border-white/20 shadow-[0_16px_40px_0_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-3 mb-8 border-b border-white/10 pb-6">
            <Camera className="w-6 h-6 text-brand-accent" />
            <h2 className="text-2xl font-bold text-white uppercase tracking-tight">Selfie Verification</h2>
          </div>
          
          <div className="bg-black rounded-2xl overflow-hidden aspect-video relative mb-6 border border-white/10 flex items-center justify-center">
            {!photo ? (
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            ) : (
              <img src={photo} alt="Captured" className="w-full h-full object-cover" />
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => { stopCamera(); setMode('view'); setPhoto(null); }}
              className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-xs transition-all border border-white/10"
            >
              Cancel
            </button>
            {!photo ? (
              <button
                onClick={takePhoto}
                className="flex-1 py-4 bg-brand-accent hover:bg-emerald-400 text-black rounded-xl font-bold uppercase tracking-widest text-xs transition-all"
              >
                Take Photo
              </button>
            ) : (
              <>
                <button
                  onClick={handleRetake}
                  className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-xs transition-all border border-white/10"
                >
                  Retake
                </button>
                <button
                  onClick={submitPresent}
                  className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl font-bold uppercase tracking-widest text-xs transition-all"
                >
                  Confirm Check-In
                </button>
              </>
            )}
          </div>
        </motion.div>
      )}

      {mode === 'absent' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-md mx-auto bg-white/10 backdrop-blur-3xl p-10 rounded-[2rem] border border-white/20 shadow-[0_16px_40px_0_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-3 mb-8 border-b border-white/10 pb-6">
            <UserX className="w-6 h-6 text-red-400" />
            <h2 className="text-2xl font-bold text-white uppercase tracking-tight">Report Absence</h2>
          </div>

          <div className="space-y-6">
            <div className="flex gap-4">
              <button
                onClick={() => setAbsentReason('SICK')}
                className={`flex-1 py-4 rounded-xl font-bold uppercase tracking-widest text-xs transition-all border ${absentReason === 'SICK' ? 'bg-orange-500/20 border-orange-500 text-orange-400' : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'}`}
              >
                Sick
              </button>
              <button
                onClick={() => setAbsentReason('OTHER')}
                className={`flex-1 py-4 rounded-xl font-bold uppercase tracking-widest text-xs transition-all border ${absentReason === 'OTHER' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'}`}
              >
                Other
              </button>
            </div>

            {absentReason === 'OTHER' && (
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-2 ml-2">Reason Details</label>
                <input 
                  type="text" 
                  value={customReason}
                  onChange={e => setCustomReason(e.target.value)}
                  className="w-full bg-brand-bg border border-white/10 rounded-xl px-5 py-4 text-white text-sm outline-none focus:border-brand-accent transition-colors"
                  placeholder="e.g. Family Event..."
                />
              </div>
            )}

            <div className="flex gap-4 pt-4">
              <button
                onClick={() => setMode('view')}
                className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-xs transition-all border border-white/10"
              >
                Cancel
              </button>
              <button
                onClick={submitAbsent}
                className="flex-1 py-4 bg-red-500 hover:bg-red-400 text-black rounded-xl font-bold uppercase tracking-widest text-xs transition-all"
              >
                Submit Absence
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
