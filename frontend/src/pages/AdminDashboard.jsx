import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, ClipboardList, Settings, CalendarRange,
  Plus, Search, Trash2, Camera, LogIn, LogOut, Download, FileEdit,
  CheckCircle2, AlertCircle, Clock, UserCheck, XCircle, ChevronRight, FileText, Menu
} from 'lucide-react';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({ total: 0, checked_in: 0, late: 0, absent: 0 });
  const [checkins, setCheckins] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [settings, setSettings] = useState({ work_start_time: '', late_threshold_minutes: '' });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [modal, setModal] = useState({ show: false, type: '', data: null });
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null, confirmText: 'ตกลง', type: 'info' });
  const [form, setForm] = useState({ id: null, name: '', employee_code: '', department: '' });

  // Filters
  const [selectedDate, setSelectedDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchData();
  }, [activeTab, selectedDate]);

  useEffect(() => {
    // SSE Real-time updates
    const eventSource = new EventSource('/api/events');
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.event_count) {
          // Refresh current data when something happens on the server
          fetchData();
        }
      } catch (err) {
        console.error("Failed to parse SSE data", err);
      }
    };

    eventSource.onerror = (err) => {
      console.error("SSE Connection Error:", err);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  const fetchData = async () => {
    try {
      const dateQuery = selectedDate ? `?date=${selectedDate}` : '';
      if (activeTab === 'dashboard') {
        const res = await fetch(`/api/stats${dateQuery}`);
        setStats(await res.json());
        const res2 = await fetch(`/api/checkins${dateQuery ? dateQuery + '&' : '?'}limit=10`);
        const data2 = await res2.json();
        setCheckins(data2.checkins || []);
      } else if (activeTab === 'checkins') {
        const res = await fetch(`/api/checkins${dateQuery}`);
        const data = await res.json();
        setCheckins(data.checkins || []);
      } else if (activeTab === 'employees') {
        const res = await fetch('/api/employees');
        const data = await res.json();
        setEmployees(data.employees || []);
      } else if (activeTab === 'leaves') {
        const res = await fetch('/api/leaves');
        const data = await res.json();
        setLeaves(data.leaves || []);
      } else if (activeTab === 'settings') {
        const res = await fetch('/api/settings');
        setSettings(await res.json());
      }
    } catch (err) {
      console.error('Data fetch error:', err);
    }
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    try {
      const isEdit = modal.type === 'edit_employee';
      const endpoint = isEdit ? '/api/employees/update' : '/api/employees';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? form : {
          name: form.name,
          employee_code: form.employee_code,
          department: form.department
        })
      });
      if (res.ok) {
        setModal({ show: false });
        setForm({ id: null, name: '', employee_code: '', department: '' });
        fetchData();
      }
    } catch (err) {
      console.error('Failed to save employee', err);
    }
  };

  const deleteEmployee = (id) => {
    setConfirmModal({
      show: true,
      title: 'ยืนยันการลบพนักงาน',
      message: 'คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลพนักงานคนนี้? ประวัติการลงเวลาที่เกี่ยวข้องจะยังคงอยู่แต่ชื่อพนักงานจะถูกแยกออก',
      confirmText: 'ลบข้อมูล',
      type: 'danger',
      onConfirm: async () => {
        try {
          const res = await fetch('/api/employees/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
          });
          if (res.ok) {
            setConfirmModal({ show: false });
            fetchData();
          }
        } catch (err) {
          console.error('Failed to delete', err);
        }
      }
    });
  };

  const updateSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      if (res.ok) alert('บันทึกการตั้งค่าแล้ว');
    } catch (err) {
      console.error('Failed to update settings', err);
    }
  };

  const updateLeaveStatus = (id, status) => {
    const actionText = status === 'approved' ? 'อนุมัติ' : 'ปฏิเสธ';
    setConfirmModal({
      show: true,
      title: `ยืนยันการ${actionText}การลา`,
      message: `คุณต้องการ${actionText}คำขอลางานนี้ใช่หรือไม่?`,
      confirmText: actionText,
      type: status === 'approved' ? 'success' : 'danger',
      onConfirm: async () => {
        try {
          const res = await fetch('/api/leaves/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, status })
          });
          if (res.ok) {
            setConfirmModal({ show: false });
            fetchData();
          }
        } catch (err) {
          console.error('Failed to update leave', err);
        }
      }
    });
  };

  const openEditEmployee = (emp) => {
    setForm({ id: emp.id, name: emp.name, employee_code: emp.employee_code, department: emp.department });
    setModal({ show: true, type: 'edit_employee' });
  };

  const exportToCSV = (dataList, filename) => {
    if (dataList.length === 0) return;
    const headers = Object.keys(dataList[0]).join(',');
    const rows = dataList.map(obj =>
      Object.values(obj).map(val => `"${val || ''}"`).join(',')
    ).join('\n');
    const csvContent = "\uFEFF" + headers + '\n' + rows; // Add BOM for Excel Thai support
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${filename}.csv`;
    link.click();
  };

  const logout = () => {
    setConfirmModal({
      show: true,
      title: 'ออกจากระบบ',
      message: 'คุณต้องการออกจากระบบจัดการใช่หรือไม่?',
      confirmText: 'ออกจากระบบ',
      type: 'danger',
      onConfirm: () => {
        document.cookie = 'admin_token=; Max-Age=0; path=/';
        window.location.reload();
      }
    });
  };

  const filteredCheckins = checkins.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredEmployees = employees.filter(e => e.name.toLowerCase().includes(searchTerm.toLowerCase()) || e.employee_code.includes(searchTerm));

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-500/30 overflow-hidden">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-transform duration-300 ease-in-out bg-slate-900/95 backdrop-blur-xl border-r border-slate-800/50 flex flex-col shadow-2xl`}>
        <div className="p-8 pb-6 border-b border-slate-800/50 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-500 to-cyan-400 p-2.5 rounded-xl shadow-lg shadow-blue-500/20">
              <Camera className="w-7 h-7 text-white" />
            </div>
            <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">PhotoTime</span>
          </div>
          <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-slate-400 hover:text-white">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <nav className="space-y-1.5 px-4">
          {[
            { id: 'dashboard', label: 'ภาพรวมระบบ', icon: LayoutDashboard },
            { id: 'checkins', label: 'ประวัติลงเวลา', icon: ClipboardList },
            { id: 'leaves', label: 'จัดการการลา', icon: CalendarRange },
            { id: 'employees', label: 'จัดการพนักงาน', icon: Users },
            { id: 'settings', label: 'ตั้งค่าระบบ', icon: Settings }
          ].map(item => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id); setSearchTerm(''); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all font-medium ${activeTab === item.id
                ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)] shadow-blue-900/20'
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
            >
              <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-blue-100' : 'text-slate-500'}`} />
              {item.label}
              {activeTab === item.id && <ChevronRight className="w-4 h-4 ml-auto opacity-50" />}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Background Effects */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-cyan-600/5 rounded-full blur-[120px] pointer-events-none"></div>

        <header className="h-auto md:h-24 py-4 px-6 md:px-10 border-b border-slate-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-950/50 backdrop-blur-md relative z-10 shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden p-2 -ml-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-white">
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                {activeTab === 'dashboard' && 'ภาพรวมระบบ'}
                {activeTab === 'checkins' && 'ประวัติการลงเวลา'}
                {activeTab === 'leaves' && 'ระบบจัดการการลา'}
                {activeTab === 'employees' && 'ข้อมูลพนักงาน'}
                {activeTab === 'settings' && 'ตั้งค่าระบบ'}
              </h1>
              <p className="text-slate-400 mt-1 font-medium">
                {activeTab === 'dashboard' && 'สถิติการมาทำงานและการลงเวลาล่าสุด'}
                {activeTab === 'checkins' && 'ประวัติการเข้า-ออกงานทั้งหมด'}
                {activeTab === 'leaves' && 'อนุมัติและดูประวัติการลางาน'}
                {activeTab === 'employees' && 'เพิ่ม ลบ แก้ไข ข้อมูลพนักงานในระบบ'}
                {activeTab === 'settings' && 'ตั้งค่าเวลาทำงานและเกณฑ์การสาย'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {(activeTab === 'dashboard' || activeTab === 'checkins') && (
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 shadow-inner">
                <CalendarRange className="w-5 h-5 text-slate-500" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-slate-300 py-2.5 outline-none cursor-pointer"
                />
                {selectedDate && (
                  <button onClick={() => setSelectedDate('')} className="text-slate-500 hover:text-rose-400"><XCircle className="w-4 h-4" /></button>
                )}
              </div>
            )}
            {activeTab === 'checkins' && (
              <button onClick={() => exportToCSV(checkins, 'checkins')} className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors border border-slate-700 font-medium">
                <Download className="w-5 h-5 text-emerald-400" /> Export CSV
              </button>
            )}
            {activeTab === 'employees' && (
              <button
                onClick={() => { setForm({ id: null, name: '', employee_code: '', department: '' }); setModal({ show: true, type: 'add_employee' }); }}
                className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)] border border-blue-400/20 font-bold"
              >
                <Plus className="w-5 h-5" /> เพิ่มพนักงานใหม่
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 md:p-10 relative z-10 pb-24">
          {activeTab === 'dashboard' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                {[
                  { label: 'พนักงานทั้งหมด', value: stats.total, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', shadow: 'shadow-blue-900/10' },
                  { label: 'มาตรงเวลา', value: stats.checked_in - stats.late, icon: UserCheck, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', shadow: 'shadow-emerald-900/10' },
                  { label: 'มาสาย', value: stats.late, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', shadow: 'shadow-amber-900/10' },
                  { label: 'ยังไม่ลงชื่อ', value: stats.absent, icon: AlertCircle, color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/20', shadow: 'shadow-rose-900/10' },
                ].map((stat, i) => (
                  <div key={i} className={`bg-slate-900/40 border ${stat.border} p-6 rounded-[2rem] backdrop-blur-xl shadow-2xl ${stat.shadow} hover:-translate-y-2 transition-all duration-300 cursor-default group relative overflow-hidden`}>
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/5 rounded-full blur-2xl group-hover:bg-white/10 transition-colors"></div>
                    <div className={`w-14 h-14 ${stat.bg} rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300`}>
                      <stat.icon className={`w-7 h-7 ${stat.color}`} />
                    </div>
                    <div className="text-5xl font-black text-white mb-1 tracking-tighter">{stat.value}</div>
                    <div className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">{stat.label}</div>
                  </div>
                ))}
              </div>

              {/* Recent Table */}
              <div className="bg-slate-900/60 border border-white/5 rounded-[2.5rem] overflow-hidden backdrop-blur-2xl shadow-2xl">
                <div className="p-8 border-b border-white/5 flex justify-between items-center bg-white/5">
                  <h2 className="text-2xl font-black text-white flex items-center gap-3"><Clock className="w-6 h-6 text-blue-400" /> ลงเวลาล่าสุด</h2>
                  <button onClick={() => setActiveTab('checkins')} className="bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2">ดูทั้งหมด <ChevronRight className="w-4 h-4" /></button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-950/50 text-slate-500 text-[10px] uppercase tracking-[0.2em]">
                      <tr>
                        <th className="px-8 py-5 font-black">รูปถ่าย</th>
                        <th className="px-8 py-5 font-black">พนักงาน</th>
                        <th className="px-8 py-5 font-black">เวลาลงชื่อ</th>
                        <th className="px-8 py-5 font-black">ประเภท</th>
                        <th className="px-8 py-5 font-black">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {checkins.length === 0 ? (
                        <tr><td colSpan="5" className="text-center py-20 text-slate-500 font-bold">ยังไม่มีข้อมูลการลงเวลาในขณะนี้</td></tr>
                      ) : checkins.slice(0, 5).map((c) => (
                        <tr key={c.id} className="hover:bg-white/[0.02] transition-all group">
                          <td className="px-8 py-5">
                            <div className="relative w-14 h-14 group/img">
                                <img
                                  src={c.photo ? `/photos/${c.photo}` : 'https://via.placeholder.com/40'}
                                  className="w-full h-full rounded-2xl object-cover cursor-pointer shadow-lg ring-2 ring-white/5 group-hover/img:ring-blue-500/50 transition-all"
                                  onClick={() => setModal({ show: true, type: 'view_photo', data: c.photo })}
                                  alt="Checkin"
                                />
                                <div className="absolute inset-0 bg-blue-600/20 opacity-0 group-hover/img:opacity-100 rounded-2xl transition-opacity flex items-center justify-center pointer-events-none">
                                    <Search className="w-5 h-5 text-white" />
                                </div>
                            </div>
                          </td>
                          <td className="px-8 py-5">
                            <div className="font-black text-white text-lg">{c.name}</div>
                            <div className="text-slate-500 text-xs font-bold">{c.employee_code || 'N/A'}</div>
                          </td>
                          <td className="px-8 py-5">
                            <div className="text-blue-400 font-mono font-bold text-lg">{c.timestamp.split(' ')[1]}</div>
                            <div className="text-slate-500 text-[10px] uppercase font-black">{c.timestamp.split(' ')[0]}</div>
                          </td>
                          <td className="px-8 py-5">
                            <span className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border ${c.check_type === 'in' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
                              {c.check_type === 'in' ? <><LogIn className="w-3 h-3"/> เข้างาน</> : <><LogOut className="w-3 h-3"/> ออกงาน</>}
                            </span>
                          </td>
                          <td className="px-8 py-5">
                            {c.is_late ? 
                                <span className="bg-amber-500/10 text-amber-500 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 w-max border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]"><AlertCircle className="w-4 h-4" /> มาสาย</span> : 
                                <span className="bg-emerald-500/10 text-emerald-500 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 w-max border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]"><CheckCircle2 className="w-4 h-4" /> ตรงเวลา</span>
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'checkins' && (
            <div className="bg-slate-900/40 border border-slate-800/50 rounded-3xl overflow-hidden backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-4 border-b border-slate-800/50 bg-slate-900/50">
                <div className="relative max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อพนักงาน..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-900/80 text-slate-400 text-sm">
                    <tr>
                      <th className="px-6 py-4 font-semibold">รูปถ่าย</th>
                      <th className="px-6 py-4 font-semibold">ชื่อพนักงาน</th>
                      <th className="px-6 py-4 font-semibold">วันที่</th>
                      <th className="px-6 py-4 font-semibold">เวลา</th>
                      <th className="px-6 py-4 font-semibold">ประเภท</th>
                      <th className="px-6 py-4 font-semibold">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {filteredCheckins.length === 0 ? (
                      <tr><td colSpan="6" className="text-center py-12 text-slate-500">ไม่พบข้อมูล</td></tr>
                    ) : filteredCheckins.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-3">
                          <img
                            src={c.photo ? `/photos/${c.photo}` : 'https://via.placeholder.com/40'}
                            className="w-10 h-10 rounded-lg object-cover cursor-pointer hover:scale-110 transition-transform shadow-sm"
                            onClick={() => setModal({ show: true, type: 'view_photo', data: c.photo })}
                            alt="Checkin"
                          />
                        </td>
                        <td className="px-6 py-3 font-bold text-slate-200">{c.name}</td>
                        <td className="px-6 py-3 text-slate-400">{c.timestamp.split(' ')[0]}</td>
                        <td className="px-6 py-3 text-slate-400 font-mono">{c.timestamp.split(' ')[1]}</td>
                        <td className="px-6 py-3">
                          <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${c.check_type === 'in' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
                            {c.check_type === 'in' ? 'เข้างาน' : 'ออกงาน'}
                          </span>
                        </td>
                        <td className="px-6 py-3">
                          {c.is_late ? <span className="text-amber-500 flex items-center gap-1"><AlertCircle className="w-4 h-4" /> สาย</span> : <span className="text-emerald-500 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> ปกติ</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'leaves' && (
            <div className="bg-slate-900/40 border border-slate-800/50 rounded-3xl overflow-hidden backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-900/80 text-slate-400 text-sm">
                    <tr>
                      <th className="px-6 py-4 font-semibold">ชื่อพนักงาน</th>
                      <th className="px-6 py-4 font-semibold">ประเภทการลา</th>
                      <th className="px-6 py-4 font-semibold">ระยะเวลา</th>
                      <th className="px-6 py-4 font-semibold">เหตุผล</th>
                      <th className="px-6 py-4 font-semibold">วันที่ยื่นเรื่อง</th>
                      <th className="px-6 py-4 font-semibold">สถานะ/จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {leaves.length === 0 ? (
                      <tr><td colSpan="6" className="text-center py-12 text-slate-500">ไม่มีประวัติการลา</td></tr>
                    ) : leaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-200">{l.name}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${l.leave_type === 'sick' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : l.leave_type === 'personal' ? 'bg-purple-500/10 border-purple-500/20 text-purple-400' : 'bg-orange-500/10 border-orange-500/20 text-orange-400'}`}>
                            {l.leave_type === 'sick' ? 'ลาป่วย' : l.leave_type === 'personal' ? 'ลากิจ' : 'พักร้อน'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-300 text-sm">
                          {l.start_date} ถึง {l.end_date}
                        </td>
                        <td className="px-6 py-4 text-slate-400 text-sm max-w-[200px] truncate" title={l.reason}>
                          {l.reason || '-'}
                        </td>
                        <td className="px-6 py-4 text-slate-500 text-sm">{l.created_at.split(' ')[0]}</td>
                        <td className="px-6 py-4">
                          {l.status === 'pending' ? (
                            <div className="flex gap-2">
                              <button onClick={() => updateLeaveStatus(l.id, 'approved')} className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/50 text-emerald-400 hover:text-white rounded-lg text-sm font-bold transition-colors">อนุมัติ</button>
                              <button onClick={() => updateLeaveStatus(l.id, 'rejected')} className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/50 text-rose-400 hover:text-white rounded-lg text-sm font-bold transition-colors">ปฏิเสธ</button>
                            </div>
                          ) : l.status === 'approved' ? (
                            <span className="text-emerald-500 flex items-center gap-1 font-bold bg-emerald-500/10 px-3 py-1.5 rounded-lg w-max"><CheckCircle2 className="w-4 h-4" /> อนุมัติแล้ว</span>
                          ) : (
                            <span className="text-rose-500 flex items-center gap-1 font-bold bg-rose-500/10 px-3 py-1.5 rounded-lg w-max"><XCircle className="w-4 h-4" /> ปฏิเสธแล้ว</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'employees' && (
            <div className="bg-slate-900/40 border border-slate-800/50 rounded-3xl overflow-hidden backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-4 border-b border-slate-800/50 bg-slate-900/50 flex justify-between items-center">
                <div className="relative w-full max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อ หรือ รหัสพนักงาน..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl py-3 pl-12 pr-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                  />
                </div>
                <button onClick={() => exportToCSV(employees, 'employees')} className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors border border-slate-700 font-medium ml-4">
                  <Download className="w-4 h-4" /> Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-900/80 text-slate-400 text-sm">
                    <tr>
                      <th className="px-6 py-4 font-semibold">รหัสพนักงาน</th>
                      <th className="px-6 py-4 font-semibold">ชื่อ-นามสกุล</th>
                      <th className="px-6 py-4 font-semibold">แผนก</th>
                      <th className="px-6 py-4 font-semibold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {filteredEmployees.length === 0 ? (
                      <tr><td colSpan="4" className="text-center py-12 text-slate-500">ไม่พบพนักงาน</td></tr>
                    ) : filteredEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-slate-400">{emp.employee_code}</td>
                        <td className="px-6 py-4 font-bold text-slate-200">{emp.name}</td>
                        <td className="px-6 py-4">
                          <span className="bg-slate-800/80 text-slate-300 px-3 py-1.5 rounded-lg text-sm border border-slate-700/50">{emp.department || '-'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openEditEmployee(emp)} className="p-2 bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white rounded-lg transition-colors border border-blue-500/20" title="แก้ไข">
                              <FileEdit className="w-5 h-5" />
                            </button>
                            <button onClick={() => deleteEmployee(emp.id)} className="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white rounded-lg transition-colors border border-rose-500/20" title="ลบ">
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="max-w-2xl bg-slate-900/40 border border-slate-800/50 rounded-3xl p-8 backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xl font-bold text-white mb-8 flex items-center gap-2"><Settings className="w-6 h-6 text-blue-400" /> ตั้งค่าระบบลงเวลา</h2>
              <form onSubmit={updateSettings} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">เวลาเข้างานปกติ</label>
                  <input
                    type="time"
                    value={settings.work_start_time}
                    onChange={e => setSettings({ ...settings, work_start_time: e.target.value })}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">อนุญาตให้เข้างานสายได้ (นาที)</label>
                  <input
                    type="number"
                    value={settings.late_threshold_minutes}
                    onChange={e => setSettings({ ...settings, late_threshold_minutes: e.target.value })}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                  />
                </div>
                <button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white py-4 rounded-xl font-bold text-lg shadow-[0_0_20px_rgba(37,99,235,0.3)] transition-all mt-4 border border-blue-400/20">
                  บันทึกการตั้งค่า
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {modal.show && (modal.type === 'add_employee' || modal.type === 'edit_employee') && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-6 z-50 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-slate-900 border border-slate-700/50 p-8 rounded-3xl w-full max-w-md shadow-2xl">
            <h2 className="text-2xl font-bold text-white mb-6">
              {modal.type === 'edit_employee' ? 'แก้ไขพนักงาน' : 'เพิ่มพนักงานใหม่'}
            </h2>
            <form onSubmit={handleSaveEmployee} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">รหัสพนักงาน</label>
                <input
                  type="text" required
                  value={form.employee_code}
                  onChange={e => setForm({ ...form, employee_code: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">ชื่อ-นามสกุล</label>
                <input
                  type="text" required
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">แผนก</label>
                <input
                  type="text"
                  value={form.department}
                  onChange={e => setForm({ ...form, department: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500 outline-none text-slate-200"
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setModal({ show: false })} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-colors">
                  ยกเลิก
                </button>
                <button type="submit" className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-colors shadow-lg shadow-blue-900/20">
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal.show && modal.type === 'view_photo' && (
        <div
          className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-6 z-50 animate-in fade-in zoom-in-95 duration-200"
          onClick={() => setModal({ show: false })}
        >
          <div className="relative max-w-2xl w-full">
            <button className="absolute -top-12 right-0 text-white hover:text-slate-300 transition-colors">
              <XCircle className="w-10 h-10" />
            </button>
            <img
              src={`/photos/${modal.data}`}
              className="w-full rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.5)] ring-1 ring-slate-800"
              alt="Full size view"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-6 z-[60] animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-slate-900 border border-white/10 p-8 rounded-[2rem] w-full max-w-sm shadow-2xl text-center">
            <div className={`w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center ${
              confirmModal.type === 'danger' ? 'bg-rose-500/20 text-rose-500' : 
              confirmModal.type === 'success' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-blue-500/20 text-blue-500'
            }`}>
              {confirmModal.type === 'danger' ? <AlertCircle className="w-10 h-10" /> : 
               confirmModal.type === 'success' ? <CheckCircle2 className="w-10 h-10" /> : <Clock className="w-10 h-10" />}
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">{confirmModal.title}</h2>
            <p className="text-slate-400 mb-8 leading-relaxed">{confirmModal.message}</p>
            <div className="flex gap-4">
              <button 
                onClick={() => setConfirmModal({ show: false })}
                className="flex-1 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all active:scale-95"
              >
                ยกเลิก
              </button>
              <button 
                onClick={confirmModal.onConfirm}
                className={`flex-1 py-3.5 rounded-xl font-bold text-white transition-all active:scale-95 shadow-lg ${
                  confirmModal.type === 'danger' ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-900/20' : 
                  confirmModal.type === 'success' ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20' : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/20'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
