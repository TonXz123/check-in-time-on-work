import React, { useState, useEffect, useRef } from 'react';
import { Camera, RefreshCw, CheckCircle, AlertCircle, User, LogIn, LogOut, FileText, Calendar, Clock, ChevronDown, Sparkles } from 'lucide-react';

const MobileCheckIn = () => {
    const [employees, setEmployees] = useState([]);
    const [selectedEmployee, setSelectedEmployee] = useState('');
    const [activeTab, setActiveTab] = useState('checkin'); // 'checkin' or 'leave'
    
    // Check-in State
    const [checkType, setCheckType] = useState('in');
    const [status, setStatus] = useState('idle'); // idle, loading, success, error
    const [message, setMessage] = useState('');
    const [capturedImage, setCapturedImage] = useState(null);
    const [isCameraActive, setIsCameraActive] = useState(false);
    
    // Leave State
    const [leaveType, setLeaveType] = useState('sick');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reason, setReason] = useState('');

    // Clock State
    const [time, setTime] = useState(new Date());

    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const fileInputRef = useRef(null);

    // Initial Load & Caching Logic
    useEffect(() => {
        fetchEmployees();
        const timer = setInterval(() => setTime(new Date()), 1000);

        // Restore from Local Storage
        const cachedImage = localStorage.getItem('pt_capturedImage');
        const cachedEmployee = localStorage.getItem('pt_selectedEmployee');
        const cachedCheckType = localStorage.getItem('pt_checkType');
        
        if (cachedImage) setCapturedImage(cachedImage);
        if (cachedEmployee) setSelectedEmployee(cachedEmployee);
        if (cachedCheckType) setCheckType(cachedCheckType);

        return () => clearInterval(timer);
    }, []);

    // Save to Local Storage
    useEffect(() => {
        if (capturedImage) localStorage.setItem('pt_capturedImage', capturedImage);
        else localStorage.removeItem('pt_capturedImage');
    }, [capturedImage]);

    useEffect(() => {
        if (selectedEmployee) localStorage.setItem('pt_selectedEmployee', selectedEmployee);
    }, [selectedEmployee]);

    useEffect(() => {
        localStorage.setItem('pt_checkType', checkType);
    }, [checkType]);

    useEffect(() => {
        // SSE Real-time updates for public page
        const eventSource = new EventSource('/api/events');
        
        eventSource.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.event_count) {
                    fetchEmployees();
                }
            } catch (err) {
                console.error("Failed to parse SSE data", err);
            }
        };

        return () => eventSource.close();
    }, []);

    const fetchEmployees = async () => {
        try {
            const res = await fetch('/api/public/employees');
            const data = await res.json();
            setEmployees(data.employees || []);
        } catch (err) {
            console.error('Failed to load employees', err);
        }
    };

    const startCamera = async () => {
        setCapturedImage(null);
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            fileInputRef.current.click();
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'user' },
                audio: false 
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                setIsCameraActive(true);
            }
        } catch (err) {
            console.error("Camera access denied", err);
            fileInputRef.current.click();
        }
    };

    const takePhoto = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas) return;

        let width = video.videoWidth;
        let height = video.videoHeight;
        const MAX_SIZE = 1600; // High resolution limit for stability
        
        if (width > height) {
            if (width > MAX_SIZE) {
                height = Math.round(height * (MAX_SIZE / width));
                width = MAX_SIZE;
            }
        } else {
            if (height > MAX_SIZE) {
                width = Math.round(width * (MAX_SIZE / height));
                height = MAX_SIZE;
            }
        }

        const context = canvas.getContext('2d');
        canvas.width = width;
        canvas.height = height;
        context.drawImage(video, 0, 0, width, height);
        
        const dataUrl = canvas.toDataURL('image/webp', 0.8);
        setCapturedImage(dataUrl);
        stopCamera();
    };

    const stopCamera = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const tracks = videoRef.current.srcObject.getTracks();
            tracks.forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        setIsCameraActive(false);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = canvasRef.current;
                if (!canvas) return;
                
                let width = img.width;
                let height = img.height;
                const MAX_SIZE = 1600; // High resolution limit
                
                if (width > height) {
                    if (width > MAX_SIZE) {
                        height = Math.round(height * (MAX_SIZE / width));
                        width = MAX_SIZE;
                    }
                } else {
                    if (height > MAX_SIZE) {
                        width = Math.round(width * (MAX_SIZE / height));
                        height = MAX_SIZE;
                    }
                }
                
                const context = canvas.getContext('2d');
                canvas.width = width;
                canvas.height = height;
                context.drawImage(img, 0, 0, width, height);
                setCapturedImage(canvas.toDataURL('image/webp', 0.8));
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    };

    const showAlert = (msg, type = 'error') => {
        setStatus(type);
        setMessage(msg);
        setTimeout(() => setStatus('idle'), 3000);
    };

    const handleCheckInSubmit = async () => {
        if (!selectedEmployee) {
            showAlert('กรุณาเลือกชื่อพนักงาน');
            return;
        }
        if (!capturedImage) {
            showAlert('กรุณาถ่ายรูปก่อนลงเวลา');
            return;
        }

        setStatus('loading');
        try {
            const res = await fetch('/api/checkin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    employee_id: parseInt(selectedEmployee),
                    photo: capturedImage,
                    check_type: checkType
                })
            });
            const data = await res.json();
            
            if (data.success) {
                setStatus('success');
                setMessage(data.is_late ? 'ลงเวลาสำเร็จ (มาสาย)' : 'ลงเวลาสำเร็จ ตรงเวลา');
                
                // Clear Cache
                localStorage.removeItem('pt_capturedImage');
                localStorage.removeItem('pt_selectedEmployee');

                setTimeout(() => {
                    setStatus('idle');
                    setCapturedImage(null);
                    setSelectedEmployee('');
                }, 3000);
            } else {
                throw new Error(data.error || 'Unknown error');
            }
        } catch (err) {
            showAlert('เกิดข้อผิดพลาด: ' + err.message);
        }
    };

    const handleLeaveSubmit = async () => {
        if (!selectedEmployee) { showAlert('กรุณาเลือกชื่อพนักงาน'); return; }
        if (!startDate || !endDate) { showAlert('กรุณาเลือกวันที่'); return; }

        setStatus('loading');
        try {
            const res = await fetch('/api/leaves', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    employee_id: parseInt(selectedEmployee),
                    leave_type: leaveType,
                    start_date: startDate,
                    end_date: endDate,
                    reason: reason
                })
            });
            const data = await res.json();
            if (data.success) {
                setStatus('success');
                setMessage('ยื่นใบลาสำเร็จ รอการอนุมัติ');
                setTimeout(() => {
                    setStatus('idle');
                    setStartDate('');
                    setEndDate('');
                    setReason('');
                    setSelectedEmployee('');
                }, 3000);
            } else {
                throw new Error(data.error || 'Unknown error');
            }
        } catch (err) {
            showAlert('เกิดข้อผิดพลาด: ' + err.message);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-500/30">
            {/* Animated Background Gradients */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] animate-pulse"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-600/10 rounded-full blur-[120px] animate-pulse delay-700"></div>
            </div>

            {/* Premium Header */}
            <header className="w-full bg-slate-900/60 backdrop-blur-2xl pt-4 pb-3 px-4 md:px-12 shadow-[0_4px_30px_rgba(0,0,0,0.3)] border-b border-white/5 flex flex-col sm:flex-row items-center justify-between sticky top-0 z-20 gap-3 sm:gap-0">
                <div className="flex items-center gap-3 group cursor-pointer">
                    <div className="bg-gradient-to-br from-blue-500 to-cyan-400 p-2 md:p-3 rounded-xl md:rounded-2xl shadow-[0_0_20px_rgba(59,130,246,0.4)] group-hover:scale-110 transition-transform duration-300">
                        <Camera className="w-6 h-6 md:w-8 md:h-8 text-white" />
                    </div>
                    <div>
                        <h1 className="text-xl md:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
                            PhotoTime <Sparkles className="w-4 h-4 text-yellow-400/80" />
                        </h1>
                        <p className="text-[8px] md:text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] ml-0.5">Time Tracking Pro</p>
                    </div>
                </div>
                
                <div className="flex flex-col items-center sm:items-end bg-slate-800/40 px-4 md:px-6 py-1.5 md:py-2 rounded-xl md:rounded-2xl border border-white/5 shadow-inner w-full sm:w-auto">
                    <div className="text-2xl md:text-4xl font-mono font-bold tracking-tighter text-blue-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                        {time.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </div>
                    <div className="text-slate-400 mt-0.5 font-medium text-[10px] md:text-sm">
                        {time.toLocaleDateString('th-TH', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 lg:py-12 flex flex-col lg:flex-row gap-8 lg:gap-16 items-start justify-center relative z-10">
                
                {/* Left Side: Camera or Illustration */}
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center animate-in fade-in slide-in-from-left-8 duration-700">
                    {activeTab === 'checkin' ? (
                        <div className="w-full max-w-sm md:max-w-md relative aspect-[3/4] sm:aspect-square lg:aspect-square bg-slate-900 rounded-[2rem] md:rounded-[3.5rem] overflow-hidden border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] ring-4 ring-slate-900/50 group">
                            {capturedImage ? (
                                <img src={capturedImage} className="w-full h-full object-cover animate-in zoom-in-110 duration-500" alt="Captured" />
                            ) : isCameraActive ? (
                                <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                            ) : (
                                <div 
                                    onClick={startCamera}
                                    className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-slate-800/80 transition-all duration-500 bg-gradient-to-b from-slate-800/50 to-slate-900/50 p-6"
                                >
                                    <div className="bg-slate-800 p-6 md:p-8 rounded-full mb-4 md:mb-6 shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)] border border-white/5 group-hover:scale-110 group-hover:bg-blue-600/20 transition-all duration-300">
                                        <Camera className="w-10 h-10 md:w-16 md:h-16 text-slate-400 group-hover:text-blue-400" />
                                    </div>
                                    <p className="text-slate-400 font-bold text-lg md:text-xl tracking-tight text-center">แตะเพื่อเปิดกล้อง</p>
                                    <p className="text-slate-500 text-xs md:text-sm mt-2 font-medium italic text-center">เพื่อยืนยันตัวตนด้วยใบหน้า</p>
                                </div>
                            )}

                            {isCameraActive && (
                                <button 
                                    onClick={takePhoto}
                                    className="absolute bottom-6 md:bottom-10 left-1/2 -translate-x-1/2 w-20 h-20 md:w-24 md:h-24 bg-white/10 backdrop-blur-xl rounded-full border-4 border-white/40 flex items-center justify-center active:scale-90 transition-all shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                                >
                                    <div className="w-14 h-14 md:w-18 md:h-18 bg-white rounded-full shadow-lg"></div>
                                </button>
                            )}
                            
                            {capturedImage && (
                                <button 
                                    onClick={startCamera}
                                    className="absolute top-4 right-4 md:top-8 md:right-8 p-3 md:p-5 bg-slate-950/60 backdrop-blur-xl border border-white/10 rounded-full hover:bg-blue-600 transition-all shadow-2xl group/btn active:scale-95"
                                >
                                    <RefreshCw className="w-5 h-5 md:w-6 md:h-6 text-white group-hover/btn:rotate-180 transition-transform duration-500" />
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="w-full max-w-sm md:max-w-md bg-indigo-950/10 border border-indigo-500/20 rounded-[2rem] md:rounded-[3.5rem] p-8 md:p-12 text-center shadow-2xl flex flex-col items-center justify-center aspect-[3/4] sm:aspect-square lg:aspect-square backdrop-blur-sm">
                            <div className="bg-indigo-900/20 p-6 md:p-10 rounded-full mb-6 md:mb-8 border border-indigo-500/20 shadow-inner">
                                <Calendar className="w-16 h-16 md:w-24 md:h-24 text-indigo-400" />
                            </div>
                            <h2 className="text-2xl md:text-4xl font-black text-white mb-2 md:mb-4 tracking-tighter">ระบบยื่นใบลา</h2>
                            <p className="text-slate-400 leading-relaxed text-sm md:text-lg font-medium">กรุณากรอกข้อมูลการลาให้ครบถ้วน<br/><span className="text-indigo-400/80">เพื่อส่งให้ผู้ดูแลระบบพิจารณา</span></p>
                        </div>
                    )}
                </div>

                {/* Right Side: Form Controls */}
                <div className="w-full lg:w-1/2 max-w-md mx-auto lg:mx-0 space-y-6 md:space-y-8 lg:mt-4 animate-in fade-in slide-in-from-right-8 duration-700 delay-100">
                    {/* Tabs */}
                    <div className="flex bg-slate-900/60 backdrop-blur-xl p-1.5 md:p-2 rounded-2xl md:rounded-[1.5rem] border border-white/5 shadow-2xl">
                        <button 
                            onClick={() => setActiveTab('checkin')}
                            className={`flex-1 py-3 md:py-4 text-sm md:text-base font-black rounded-xl transition-all duration-300 ${activeTab === 'checkin' ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-[0_8px_20px_rgba(37,99,235,0.4)]' : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/40'}`}
                        >
                            ลงเวลาทำงาน
                        </button>
                        <button 
                            onClick={() => setActiveTab('leave')}
                            className={`flex-1 py-3 md:py-4 text-sm md:text-base font-black rounded-xl transition-all duration-300 ${activeTab === 'leave' ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-[0_8px_20px_rgba(79,70,229,0.4)]' : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/40'}`}
                        >
                            ยื่นขอลางาน
                        </button>
                    </div>

                {/* Common Employee Selector */}
                <div className="relative group">
                    <div className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 w-7 h-7 md:w-8 md:h-8 flex items-center justify-center bg-slate-800 rounded-lg border border-white/5 shadow-sm">
                        <User className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-400" />
                    </div>
                    <select 
                        value={selectedEmployee}
                        onChange={(e) => setSelectedEmployee(e.target.value)}
                        className="w-full bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-xl md:rounded-2xl py-4 md:py-5 pl-12 md:pl-16 pr-10 md:pr-12 focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold shadow-xl transition-all hover:border-blue-500/50 text-white text-sm md:text-base"
                    >
                        <option value="">-- เลือกชื่อของคุณ --</option>
                        {employees.map(emp => (
                            <option key={emp.id} value={emp.id} className="bg-slate-900">{emp.employee_code} - {emp.name}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-4 md:right-5 top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-slate-500 pointer-events-none" />
                </div>

                {activeTab === 'checkin' ? (
                    <div className="space-y-6 md:space-y-8 animate-in fade-in zoom-in-95 duration-300">
                        <input type="file" ref={fileInputRef} accept="image/*" capture="user" className="hidden" onChange={handleFileChange} />
                        <canvas ref={canvasRef} className="hidden" />

                        <div className="grid grid-cols-2 gap-3 md:gap-5">
                            <button 
                                onClick={() => setCheckType('in')}
                                className={`flex flex-col items-center justify-center gap-2 md:gap-3 py-4 md:py-6 rounded-2xl md:rounded-3xl border-2 transition-all duration-300 active:scale-95 ${
                                    checkType === 'in' 
                                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/20' 
                                    : 'bg-slate-900/40 border-slate-800 text-slate-500 hover:border-slate-600'
                                }`}
                            >
                                <div className={`p-2 md:p-3 rounded-lg md:rounded-xl ${checkType === 'in' ? 'bg-emerald-500 text-white' : 'bg-slate-800'}`}>
                                    <LogIn className="w-5 h-5 md:w-6 md:h-6" />
                                </div>
                                <span className="font-black text-lg md:text-xl">เข้างาน</span>
                            </button>
                            <button 
                                onClick={() => setCheckType('out')}
                                className={`flex flex-col items-center justify-center gap-2 md:gap-3 py-4 md:py-6 rounded-2xl md:rounded-3xl border-2 transition-all duration-300 active:scale-95 ${
                                    checkType === 'out' 
                                    ? 'bg-rose-500/10 border-rose-500 text-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.2)] ring-1 ring-rose-500/20' 
                                    : 'bg-slate-900/40 border-slate-800 text-slate-500 hover:border-slate-600'
                                }`}
                            >
                                <div className={`p-2 md:p-3 rounded-lg md:rounded-xl ${checkType === 'out' ? 'bg-rose-500 text-white' : 'bg-slate-800'}`}>
                                    <LogOut className="w-5 h-5 md:w-6 md:h-6" />
                                </div>
                                <span className="font-black text-lg md:text-xl">ออกงาน</span>
                            </button>
                        </div>

                        <button 
                            onClick={handleCheckInSubmit}
                            disabled={status === 'loading'}
                            className="w-full bg-gradient-to-r from-blue-600 to-blue-400 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed py-4 md:py-6 rounded-2xl md:rounded-[2rem] font-black text-lg md:text-2xl shadow-[0_15px_30px_-5px_rgba(37,99,235,0.5)] transition-all active:scale-[0.97] border border-blue-400/30 text-white group"
                        >
                            {status === 'loading' ? (
                                <div className="flex items-center justify-center gap-2 md:gap-3">
                                    <div className="w-5 h-5 md:w-6 md:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    <span>กำลังบันทึก...</span>
                                </div>
                            ) : (
                                <span className="group-hover:tracking-wider transition-all">ยืนยันการลงเวลา</span>
                            )}
                        </button>
                    </div>
                ) : (
                    <div className="space-y-6 md:space-y-8 animate-in fade-in zoom-in-95 duration-300">
                        {/* Leave Form */}
                        <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-[1.5rem] md:rounded-[2.5rem] p-5 md:p-8 shadow-2xl space-y-5 md:space-y-6">
                            <div className="space-y-4 md:space-y-5">
                                <div>
                                    <label className="block text-[10px] md:text-sm font-black text-slate-400 mb-2 md:mb-3 uppercase tracking-widest">ประเภทการลา</label>
                                    <div className="grid grid-cols-3 gap-2 md:gap-3">
                                        {['sick', 'personal', 'vacation'].map(type => (
                                            <button 
                                                key={type}
                                                onClick={() => setLeaveType(type)}
                                                className={`py-3 md:py-4 text-[10px] md:text-sm font-black rounded-xl md:rounded-2xl border-2 transition-all ${leaveType === type ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300 shadow-lg shadow-indigo-500/10' : 'bg-slate-950 border-slate-800/50 text-slate-500'}`}
                                            >
                                                {type === 'sick' ? 'ลาป่วย' : type === 'personal' ? 'ลากิจ' : 'พักร้อน'}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-5">
                                    <div>
                                        <label className="block text-[10px] md:text-sm font-black text-slate-400 mb-2 md:mb-3 uppercase tracking-widest">วันที่เริ่ม</label>
                                        <div className="relative">
                                            <Calendar className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-indigo-400" />
                                            <input 
                                                type="date" 
                                                value={startDate}
                                                onChange={e => setStartDate(e.target.value)}
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl md:rounded-2xl py-3 md:py-4 pl-10 md:pl-12 pr-3 md:pr-4 text-xs md:text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] md:text-sm font-black text-slate-400 mb-2 md:mb-3 uppercase tracking-widest">ถึงวันที่</label>
                                        <div className="relative">
                                            <Calendar className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-indigo-400" />
                                            <input 
                                                type="date" 
                                                value={endDate}
                                                onChange={e => setEndDate(e.target.value)}
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl md:rounded-2xl py-3 md:py-4 pl-10 md:pl-12 pr-3 md:pr-4 text-xs md:text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] md:text-sm font-black text-slate-400 mb-2 md:mb-3 uppercase tracking-widest">เหตุผลการลา</label>
                                    <div className="relative">
                                        <FileText className="absolute left-3 md:left-4 top-4 md:top-5 w-4 h-4 md:w-5 md:h-5 text-indigo-400" />
                                        <textarea 
                                            value={reason}
                                            onChange={e => setReason(e.target.value)}
                                            rows="3"
                                            placeholder="กรุณาระบุรายละเอียดการลา..."
                                            className="w-full bg-slate-950 border border-slate-800 rounded-xl md:rounded-2xl py-3 md:py-4 pl-10 md:pl-12 pr-3 md:pr-4 text-xs md:text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none resize-none transition-all"
                                        ></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={handleLeaveSubmit}
                            disabled={status === 'loading'}
                            className="w-full bg-gradient-to-r from-indigo-600 to-indigo-400 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed py-4 md:py-6 rounded-2xl md:rounded-[2rem] font-black text-lg md:text-2xl shadow-[0_15px_30px_-5px_rgba(79,70,229,0.5)] transition-all active:scale-[0.97] border border-indigo-400/30 text-white flex items-center justify-center gap-2 md:gap-3 group"
                        >
                            {status === 'loading' ? (
                                <>
                                    <div className="w-5 h-5 md:w-6 md:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    <span>กำลังส่ง...</span>
                                </>
                            ) : (
                                <>
                                    <FileText className="w-5 h-5 md:w-6 md:h-6 group-hover:scale-110 transition-transform" /> 
                                    <span>ยืนยันการส่งใบลา</span>
                                </>
                            )}
                        </button>
                    </div>
                )}
                </div>
            </main>

            {/* Status Overlays */}
            {(status === 'success' || status === 'error') && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 md:p-6 z-50 animate-in fade-in zoom-in-95 duration-500">
                    <div className={`bg-slate-900 border ${status === 'success' ? 'border-emerald-500/50 shadow-[0_0_50px_rgba(16,185,129,0.2)]' : 'border-rose-500/50 shadow-[0_0_50px_rgba(244,63,94,0.2)]'} p-6 md:p-10 rounded-[2rem] md:rounded-[3rem] text-center max-w-sm w-full ring-1 ${status === 'success' ? 'ring-emerald-500/20' : 'ring-rose-500/20'} animate-in slide-in-from-bottom-8 duration-700`}>
                        <div className={`w-20 h-20 md:w-28 md:h-28 ${status === 'success' ? 'bg-emerald-500/10' : 'bg-rose-500/10'} rounded-full flex items-center justify-center mx-auto mb-6 md:mb-8 relative`}>
                            <div className={`absolute inset-0 ${status === 'success' ? 'bg-emerald-500/20' : 'bg-rose-500/20'} rounded-full animate-ping`}></div>
                            {status === 'success' ? (
                                <CheckCircle className="w-10 h-10 md:w-14 md:h-14 text-emerald-500 relative z-10" />
                            ) : (
                                <AlertCircle className="w-10 h-10 md:w-14 md:h-14 text-rose-500 relative z-10" />
                            )}
                        </div>
                        <h2 className="text-2xl md:text-3xl font-black mb-2 md:mb-3 text-white tracking-tight">{status === 'success' ? 'สำเร็จ!' : 'เกิดข้อผิดพลาด'}</h2>
                        <p className={`text-sm md:text-lg font-medium ${status === 'success' ? 'text-emerald-200/70' : 'text-rose-200/70'}`}>{message}</p>
                        <button 
                            onClick={() => setStatus('idle')}
                            className={`mt-6 md:mt-8 w-full py-3 md:py-4 rounded-xl md:rounded-2xl font-bold transition-all active:scale-95 ${status === 'success' ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20' : 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/20'}`}
                        >
                            ตกลง
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MobileCheckIn;
