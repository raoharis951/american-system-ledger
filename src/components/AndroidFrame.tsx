import React, { useState, useEffect } from 'react';
import { Wifi, Battery, Signal, ChevronLeft, Bell, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WebNotification } from '../types';

interface AndroidFrameProps {
  children: React.ReactNode;
  onHomePress: () => void;
  onBackPress?: () => void;
  currentScreenName: string;
  notifications: WebNotification[];
  onClearNotifications: () => void;
  onMarkNotificationRead: (id: string) => void;
}

export default function AndroidFrame({
  children,
  onHomePress,
  onBackPress,
  currentScreenName,
  notifications,
  onClearNotifications,
  onMarkNotificationRead,
}: AndroidFrameProps) {
  const [time, setTime] = useState<string>('12:00 PM');
  const [batteryLevel, setBatteryLevel] = useState<number>(88);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Sync internal clock to local time
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12; // the hour '0' should be '12'
      setTime(`${hours}:${minutes} ${ampm}`);
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Simulate subtle battery discharge or charge
  useEffect(() => {
    const interval = setInterval(() => {
      setBatteryLevel((prev) => {
        if (prev <= 10) return 95; // Reset to simulate full charge
        return prev - 1;
      });
    }, 180000);
    return () => clearInterval(interval);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative mx-auto flex flex-col items-center justify-center py-6 px-2 md:py-8">
      {/* Decorative Outer Matte Phone Body */}
      <div 
        id="phone-shell"
        className="relative w-full max-w-[412px] h-[840px] bg-neutral-900 rounded-[52px] border-[12px] border-neutral-800 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden select-none"
      >
        {/* Antennas and Physical Button Grooves on Left / Right Frame */}
        <div className="absolute right-[-12px] top-32 w-1.5 h-12 bg-neutral-700 rounded-l-md pointer-events-auto cursor-pointer hover:bg-neutral-600 active:bg-neutral-500 transition-colors" title="Volume Up"></div>
        <div className="absolute right-[-12px] top-48 w-1.5 h-12 bg-neutral-700 rounded-l-md pointer-events-auto cursor-pointer hover:bg-neutral-600 active:bg-neutral-500 transition-colors" title="Volume Down"></div>
        <div className="absolute right-[-12px] top-68 w-1.5 h-16 bg-neutral-600 rounded-l-md pointer-events-auto cursor-pointer hover:bg-neutral-500 active:bg-neutral-400 transition-colors" title="Power Key"></div>

        {/* --- Top Camera Punch Hole (Dynamic Notch) --- */}
        <div className="absolute top-2 left-1/2 transform -translate-x-1/2 w-6 h-6 bg-black rounded-full z-50 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800"></div>
        </div>

        {/* --- Android Status Bar --- */}
        <div 
          onClick={() => setIsNotificationOpen(!isNotificationOpen)}
          className="h-11 bg-slate-900 text-neutral-200 px-7 flex items-end justify-between pb-1.5 text-xs font-sans tracking-wide z-40 select-none cursor-pointer hover:bg-slate-800/80 transition-colors border-b border-white/5"
        >
          {/* Left: Ticking Time & Mini Unread Notification Badge */}
          <div className="flex items-center gap-2">
            <span className="font-medium">{time.split(' ')[0]}</span>
            {unreadCount > 0 && (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            )}
          </div>

          {/* Right: Network Signatures, Wifi strength, Battery */}
          <div className="flex items-center gap-2 text-[11px]">
            <Signal className="w-3.5 h-3.5 text-neutral-300" strokeWidth={2.5} />
            <span className="text-[10px] font-semibold text-neutral-400">5G</span>
            <Wifi className="w-3.5 h-3.5 text-neutral-300" strokeWidth={2.5} />
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-neutral-400">{batteryLevel}%</span>
              <Battery className="w-4 h-4 text-neutral-300" strokeWidth={2} />
            </div>
          </div>
        </div>

        {/* --- Android Notification Shade Slider Overlay --- */}
        <AnimatePresence>
          {isNotificationOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'calc(100% - 92px)', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="absolute top-11 left-0 w-full bg-slate-950/98 backdrop-blur-md z-40 text-white flex flex-col overflow-hidden border-b border-white/10"
            >
              <div className="p-5 flex-1 overflow-y-auto font-sans">
                {/* Header info */}
                <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-emerald-400" />
                    <span className="font-semibold text-sm tracking-wide uppercase text-neutral-400">Quick Notifications</span>
                  </div>
                  {notifications.length > 0 && (
                    <button 
                      onClick={() => {
                        onClearNotifications();
                        setIsNotificationOpen(false);
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300 active:scale-95 transition-all px-2.5 py-1 rounded bg-rose-500/10"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {/* Notifications List */}
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="h-12 w-12 bg-neutral-900 rounded-full flex items-center justify-center mb-3">
                      <Bell className="w-6 h-6 text-neutral-600" />
                    </div>
                    <p className="text-neutral-400 text-sm font-medium">Your notifications are clear</p>
                    <p className="text-neutral-600 text-xs mt-1">Daily updates and split entries will show up here.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((notif) => (
                      <motion.div
                        key={notif.id}
                        initial={{ x: -20, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        className={`p-3.5 rounded-xl border ${
                          notif.read ? 'bg-neutral-900/40 border-neutral-800' : 'bg-neutral-900 border-emerald-500/20'
                        } transition-colors cursor-pointer relative`}
                        onClick={() => {
                          onMarkNotificationRead(notif.id);
                        }}
                      >
                        {!notif.read && (
                          <div className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-emerald-400"></div>
                        )}
                        <h4 className="font-semibold text-[13px] text-white pr-4">{notif.title}</h4>
                        <p className="text-neutral-400 text-xs mt-1 leading-relaxed">{notif.body}</p>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-[10px] font-mono text-neutral-500">{notif.time}</span>
                          {!notif.read && (
                            <span className="text-[10px] text-emerald-400 font-medium">Mark Read</span>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Quick Settings Panel in Shade */}
              <div className="p-4 bg-slate-900/80 border-t border-white/5 flex justify-between items-center text-xs text-neutral-400">
                <span className="font-mono text-[10px]">SYSTEM VERSION: 14.0.0 (MD3)</span>
                <button 
                  onClick={() => setIsNotificationOpen(false)}
                  className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 active:scale-95 transition-all text-white rounded-lg font-medium"
                >
                  Close Panel
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- Main App Content Viewport --- */}
        <div id="phone-viewport" className="flex-1 overflow-hidden bg-neutral-950 flex flex-col relative">
          {children}
        </div>

        {/* --- Android Navigation soft keys --- */}
        <div 
          id="phone-navbar"
          className="h-12 bg-slate-950/98 border-t border-white/5 flex items-center justify-around text-neutral-400 px-6 z-40 select-none pb-1"
        >
          {/* Back button */}
          <button 
            onClick={onBackPress}
            className="p-2 transition-all active:scale-75 flex items-center justify-center rounded-full hover:bg-white/5 cursor-pointer max-w-[40px] text-neutral-400 hover:text-white"
            title="Android Back Button"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Home button (Standard Circle) */}
          <button 
            onClick={onHomePress}
            className="p-2 transition-all active:scale-75 flex items-center justify-center rounded-full hover:bg-white/5 cursor-pointer text-neutral-400 hover:text-white"
            title="Android Home Button"
          >
            <div className="w-4 h-4 rounded-full border-[2.5px] border-current"></div>
          </button>

          {/* Recents button (Standard Square) */}
          <button 
            onClick={onHomePress}
            className="p-2 transition-all active:scale-75 flex items-center justify-center rounded-full hover:bg-white/5 cursor-pointer text-neutral-400 hover:text-white"
            title="Android Recents Button"
          >
            <div className="w-3.5 h-3.5 border-[2.5px] border-current rounded-sm"></div>
          </button>
        </div>
      </div>
    </div>
  );
}
