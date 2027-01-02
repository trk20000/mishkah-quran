import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Heart,
  Home,
  Sparkles,
  Search,
  Sun,
  Moon,
  BookMarked,
  Wifi,
  WifiOff,
  Download,
  MoonStar,
  X,
  Share,
  Smartphone,
} from 'lucide-react';
import type { NavTab, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { isNativeAndroid } from '../lib/nativeAndroid';

interface LayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  isOnline: boolean;
  canInstall: boolean;
  isInstalled: boolean;
  onInstallPwa: () => void;
  ramadanMode: boolean;
  onToggleRamadanMode: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'quran', label: 'المصحف', icon: BookOpen },
  { id: 'tadabbur', label: 'التدبر والبحث', icon: Search },
  { id: 'hifz', label: 'الحفظ والتجويد', icon: Sparkles },
  { id: 'prayer', label: 'الصلاة والقبلة', icon: Compass },
  { id: 'adhkar', label: 'الأذكار والرقية', icon: Heart },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  theme,
  onThemeChange,
  isOnline,
  canInstall,
  isInstalled,
  onInstallPwa,
  ramadanMode,
  onToggleRamadanMode,
  children,
}) => {
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const handleInstallClick = () => {
    if (canInstall) {
      onInstallPwa();
    } else {
      setShowInstallHelp(true);
    }
  };
  const cycleTheme = () => {
    const order: ThemeMode[] = ['paper', 'light', 'dark'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    onThemeChange(next);
  };

  const themeLabel =
    theme === 'paper' ? 'ورق المصحف' : theme === 'light' ? 'صفاء نهاري' : 'ليلي هادئ';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header */}
      <header
        className="sticky top-0 z-40 backdrop-blur-md border-b transition-colors"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 min-w-0">
          {/* Brand */}
          <button
            onClick={() => onTabChange('home')}
            className="flex items-center gap-2 sm:gap-2.5 text-right group cursor-pointer shrink-0"
          >
            <BrandLogo size={38} className="shrink-0 transition-transform group-hover:scale-105 drop-shadow-sm" />
            <div>
              <h1
                className="font-amiri text-2xl sm:text-[26px] font-bold leading-none tracking-tight"
                style={{ color: 'var(--brand-primary)' }}
              >
                مِشكاة
              </h1>
              <p className="hidden sm:block lg:hidden 2xl:block text-[11px] mt-1 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                القرآن الكريم وحصن المسلم
              </p>
            </div>
          </button>

          {/* Mobile Center PWA Install Button (between Logo and Theme/Ramadan controls) */}
          {!isInstalled && (
            <button
              onClick={handleInstallClick}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white shadow-md cursor-pointer transition-transform active:scale-95 shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--brand-primary) 0%, #156d53 100%)',
                border: '1px solid rgba(233, 201, 130, 0.45)',
              }}
              aria-label="تثبيت تطبيق مشكاة على الهاتف"
            >
              <Download className="w-3.5 h-3.5 text-amber-200" />
              <span>تثبيت التطبيق</span>
            </button>
          )}

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 min-w-0 shrink" aria-label="التنقل الرئيسي">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className="flex items-center gap-1.5 px-2 xl:px-2.5 2xl:px-3 py-1.5 rounded-xl text-xs 2xl:text-sm font-medium transition-all cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                    color: active ? 'var(--brand-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Utilities */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isInstalled && (
              <button
                onClick={handleInstallClick}
                className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer transition-transform hover:scale-[1.02] whitespace-nowrap"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>تثبيت التطبيق</span>
              </button>
            )}

            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: isOnline ? 'var(--brand-primary)' : 'var(--accent-gold)',
              }}
              title={isOnline ? 'متصل — البيانات محفوظة محلياً' : 'وضع عدم الاتصال — المصحف والأذكار والمواقيت تعمل بالكامل'}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5 shrink-0" /> : <WifiOff className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden 2xl:inline">{isOnline ? 'متصل' : 'دون إنترنت'}</span>
            </span>

            <button
              onClick={onToggleRamadanMode}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: ramadanMode ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                borderColor: ramadanMode ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: ramadanMode ? '#fff' : 'var(--accent-gold)',
              }}
              title="تفعيل أو إيقاف وضع رمضان والمناسبات والأعياد"
              aria-label="وضع رمضان"
            >
              <MoonStar className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">وضع رمضان</span>
            </button>

            <button
              onClick={cycleTheme}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title={`تبديل سمة القراءة (${themeLabel})`}
            >
              {theme === 'paper' && <BookMarked className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-gold)' }} />}
              {theme === 'light' && <Sun className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-gold)' }} />}
              {theme === 'dark' && <Moon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-primary)' }} />}
              <span className="hidden xl:inline">{themeLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Footer (Visible on Mobile & Desktop, with clearance for floating audio bar) */}
      <footer
        className="border-t py-6 pb-44 lg:pb-36 px-4 text-center text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 70%, transparent)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="max-w-4xl mx-auto flex flex-col items-center gap-3">
          {!isNativeAndroid() && (
            <a
              href="https://github.com/trk20000/mishkah-quran/releases/latest/download/mishkah-release.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, var(--brand-primary) 0%, #156d53 100%)',
                border: '1px solid rgba(233, 201, 130, 0.45)',
              }}
            >
              <Smartphone className="w-4 h-4 text-amber-200" />
              <span>تحميل تطبيق مِشكاة الرسمي لنظام Android (v{__APP_VERSION__})</span>
              <Download className="w-3.5 h-3.5 text-amber-200" />
            </a>
          )}
          <a
            href="https://octasolutions.net"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl border transition-transform hover:scale-[1.02]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            title="زيارة موقع شركة حلول أوكتا المحدودة"
          >
            <img
              src="/icons/octa-logo.png"
              alt="شعار شركة حلول أوكتا المحدودة"
              className="h-8 w-auto object-contain rounded-md bg-white px-1.5 py-0.5"
            />
            <div className="text-right">
              <div className="font-bold text-xs sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                هذا التطبيق من تطوير شركة حلول أوكتا المحدودة
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--brand-primary)' }} dir="ltr">
                octasolutions.net ↗
              </div>
            </div>
          </a>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            © {new Date().getFullYear()} شركة حلول أوكتا المحدودة — كافة الحقوق محفوظة • تطبيق مِشكاة للقرآن الكريم
          </p>
        </div>
      </footer>

      {/* PWA Install Guide Modal (for iOS Safari & browsers without native prompt) */}
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowInstallHelp(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="mishkah-card mishkah-ornament-border p-6 max-w-sm w-full space-y-4 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2" style={{ color: 'var(--brand-primary)' }}>
                <Download className="w-5 h-5" />
                <span>تثبيت تطبيق «مِشكاة» على هاتفك</span>
              </h3>
              <button onClick={() => setShowInstallHelp(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              لتثبيت التطبيق على الشاشة الرئيسية والعمل دون إنترنت كأنه تطبيق أصلي:
            </p>
            <div className="space-y-2.5 text-xs">
              <a
                href="https://github.com/trk20000/mishkah-quran/releases/latest/download/mishkah-release.apk"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Smartphone className="w-4 h-4 text-amber-200" />
                <span>تحميل تطبيق Android الرسمي (v{__APP_VERSION__} APK)</span>
              </a>
              <div className="p-3 rounded-xl space-y-1" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--brand-primary)' }}>
                  <Share className="w-3.5 h-3.5" />
                  <span>على أجهزة iPhone (Safari):</span>
                </div>
                <p style={{ color: 'var(--text-secondary)' }}>
                  اضغط على زر <strong>المشاركة</strong> في أسفل المتصفح، ثم اختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong>.
                </p>
              </div>
              <div className="p-3 rounded-xl space-y-1" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-bold" style={{ color: 'var(--brand-primary)' }}>
                  على أجهزة Android (Chrome):
                </div>
                <p style={{ color: 'var(--text-secondary)' }}>
                  اضغط على قائمة المتصفح (<strong>⋮</strong>) بالأعلى، ثم اختر <strong>«تثبيت التطبيق» (Install App)</strong>.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowInstallHelp(false)}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              فهمت، إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Bottom Dock */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-lg px-2 py-1.5"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
        aria-label="شريط التنقل السفلي"
      >
        <div className="grid grid-cols-6 gap-0.5 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className="flex flex-col items-center justify-center py-1.5 rounded-xl transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                  color: active ? 'var(--brand-primary)' : 'var(--text-muted)',
                }}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[10px] font-medium leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
