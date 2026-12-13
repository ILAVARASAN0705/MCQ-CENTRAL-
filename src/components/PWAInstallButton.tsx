import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    setShowInstructions(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install App for Offline Use"
        aria-label="Install App"
        className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors cursor-pointer shrink-0 ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#1daa61]" />
        <span>Install</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#1daa61]/10 text-[#1daa61] flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Install App</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>Add WeSphere to your home screen for instant offline access:</p>
                <ol className="list-decimal list-inside space-y-2 text-slate-700">
                  <li className="flex items-center gap-1.5">
                    <span>1. Tap the</span>
                    <Share className="w-3.5 h-3.5 inline text-slate-900" />
                    <span className="font-semibold">Share</span>
                    <span>button in Safari.</span>
                  </li>
                  <li>
                    2. Choose <span className="font-semibold">Add to Home Screen</span>.
                  </li>
                  <li>
                    3. Tap <span className="font-semibold">Add</span> in the top corner.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>
                  Install WeSphere directly from your browser for offline access and a native full-screen experience:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-700">
                  <li>Open the app in its own browser tab (Chrome, Edge, or Safari).</li>
                  <li>
                    Click the <span className="font-semibold">Install App</span> icon in the address bar or browser menu.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="mt-4 w-full py-2 rounded-xl bg-[#1daa61] hover:bg-[#189455] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
