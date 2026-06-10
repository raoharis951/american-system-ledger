import React, { useState, useEffect } from 'react';
import { Wifi, Battery, Signal, ArrowLeft, Bell, Compass } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WebNotification } from '../types';

interface IosFrameProps {
  children: React.ReactNode;
  onHomePress: () => void;
  onBackPress?: () => void;
  currentScreenName: string;
  notifications: WebNotification[];
  onClearNotifications: () => void;
  onMarkNotificationRead: (id: string) => void;
}

export default function IosFrame({
  children,
  onHomePress,
  onBackPress,
  currentScreenName,
  notifications,
  onClearNotifications,
  onMarkNotificationRead,
}: IosFrameProps) {
  const [time, setTime] = useState<string>('09:41');
  const [batteryLevel, setBatteryLevel] = useState<number>(100);
  const [isAlertActive, setIsAlertActive] = useState<boolean>(false);
  const [latestNotification, setLatestNotification] = useState<WebNotification | null>(null);

  // Sync internal iOS clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const minutes = now.getMinutes().toString().padStart(2, '0');
      setTime(`${hours}:${minutes}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Alert slide down banner for new notification arriving
  useEffect(() => {
    const unread = notifications.filter(n => !n.read);
    if (unread.length > 0) {
      setLatestNotification(unread[0]);
      setIsAlertActive(true);
      const timer = setTimeout(() => {
        setIsAlertActive(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [notifications]);

  return (
    <div className="relative mx-auto flex flex-col items-center justify-center py-6 px-2 md:py-8">
      {/* Premium Outer iPhone Matte Frame */}
      <div 
        id="ios-phone-shell"
        className="relative w-full max-w-[400px] h-[835px] bg-neutral-900 rounded-[56px] border-[10px] border-neutral-800 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden select-none outline outline-1 outline-neutral-800"
      >
        {/* Physical Ring/Silent toggle and Volume Buttons */}
        <div className="absolute left-[-10px] top-28 w-1 h-8 bg-neutral-700 rounded-r-md"></div>
        <div className="absolute left-[-10px] top-40 w-1 h-12 bg-neutral-700 rounded-r-md"></div>
        <div className="absolute left-[-10px] top-56 w-1 h-12 bg-neutral-700 rounded-r-md"></div>
        <div className="absolute right-[-10px] top-44 w-1 h-16 bg-neutral-700 rounded-l-md"></div>

        {/* --- Apple Style Notch / Dynamic Island --- */}
        <div className="absolute top-3.5 left-1/2 transform -translate-x-1/2 w-28 h-6.5 bg-black rounded-full z-50 flex items-center justify-between px-3">
          {/* TrueDepth camera dots */}
          <div className="w-2 h-2 rounded-full bg-indigo-950/40 border border-indigo-900/10"></div>
          {/* Interactive activity indicator dot */}
          {notifications.filter(n => !n.read).length > 0 && (
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
          )}
          <div className="w-3.5 h-1 bg-neutral-950 rounded-full"></div>
        </div>

        {/* --- iOS System Status Line --- */}
        <div className="h-12 bg-slate-900 text-white px-7 flex items-end justify-between pb-2 text-[11px] font-sans font-bold z-40 select-none border-b border-white/5">
          {/* Time on top-left */}
          <div className="flex items-center gap-1">
            <span>{time}</span>
          </div>

          {/* Right widgets: Carrier Signal, Wifi, Battery bar */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-0.5">
              <Signal className="w-3.5 h-3.5" strokeWidth={3} />
              <span className="text-[9px] font-mono">LTE</span>
            </div>
            <Wifi className="w-3.5 h-3.5" strokeWidth={3} />
            <div className="flex items-center gap-1">
              <span className="text-[9px] font-mono">99%</span>
              <div className="w-5.5 h-3 border border-white/40 rounded-sm p-0.5 flex items-center">
                <div className="w-full h-full bg-emerald-400 rounded-2xs"></div>
              </div>
            </div>
          </div>
        </div>

        {/* --- Dynamic Island Droppy Alerts --- */}
        <AnimatePresence>
          {isAlertActive && latestNotification && (
            <motion.div
              initial={{ y: -60, opacity: 0, scale: 0.9 }}
              animate={{ y: 2, opacity: 1, scale: 1 }}
              exit={{ y: -60, opacity: 0, scale: 0.9 }}
              onClick={() => setIsAlertActive(false)}
              className="absolute top-12 left-3 right-3 bg-black/95 text-white p-3 rounded-2xl z-50 border border-white/10 shadow-2xl cursor-pointer font-sans"
            >
              <div className="flex items-start gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <h5 className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">American System</h5>
                  <p className="text-xs font-bold text-white truncate mt-0.5">{latestNotification.title}</p>
                  <p className="text-[10px] text-neutral-400 line-clamp-2 leading-tight mt-0.5">{latestNotification.body}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- iPhone Content Frame Viewport --- */}
        <div id="ios-phone-viewport" className="flex-1 overflow-hidden bg-slate-950 flex flex-col relative">
          {children}
        </div>

        {/* --- iOS Screen Bottom Notch Home Sweep Bar ---- */}
        <div 
          onClick={onHomePress}
          className="h-7.5 bg-slate-900 border-t border-white/5 flex flex-col items-center justify-center z-40 select-none cursor-pointer"
          title="Sweep up/Tap to navigate home"
        >
          {/* Thin pill gesture bar */}
          <div className="w-32 h-1.5 bg-neutral-600 rounded-full hover:bg-neutral-400 transition-all"></div>
        </div>
      </div>
    </div>
  );
}
