import React, {useState} from 'react';
import {Download, Share, WifiOff, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs text-[#647077] dark:text-[#8E9AA3] whitespace-nowrap shrink-0">
        Installed
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#1D2429] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5" />
        {isIOS ? 'Add to Home Screen' : isInstallable ? 'Install App' : 'Home Screen Guide'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Add Daymark to your home screen
                </h3>
                <p className="mt-1 text-sm text-[#647077] dark:text-[#8E9AA3]">
                  Open Daymark like a native app and keep your streaks one tap away.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close guide"
                className="p-2 -mr-2 -mt-2 rounded-lg text-[#647077] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#323B41] dark:text-[#C7D0D6]">
              <div className="pb-4 border-b border-[#EDF0F2] dark:border-[#222A30]">
                <p className="font-medium text-[#111618] dark:text-[#EEF2F4]">iPhone & iPad (Safari)</p>
                <p className="mt-1 leading-relaxed text-[#647077] dark:text-[#8E9AA3]">
                  Tap the <Share className="inline w-3.5 h-3.5 mx-0.5 -mt-0.5" /> Share button in the browser bar, then choose Add to Home Screen.
                </p>
              </div>
              <div className="pb-4 border-b border-[#EDF0F2] dark:border-[#222A30]">
                <p className="font-medium text-[#111618] dark:text-[#EEF2F4]">Android & Desktop (Chrome / Edge)</p>
                <p className="mt-1 leading-relaxed text-[#647077] dark:text-[#8E9AA3]">
                  Open the browser menu and select Install app or Add to Home Screen.
                </p>
              </div>
              <div>
                <p className="font-medium text-[#111618] dark:text-[#EEF2F4]">Pin a single-goal widget</p>
                <p className="mt-1 leading-relaxed text-[#647077] dark:text-[#8E9AA3]">
                  In the Widgets tab, copy any goal&apos;s standalone widget link and save that URL directly to your home screen or desktop dock.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#111618] dark:bg-[#EEF2F4] text-white dark:text-[#0E1113] text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline mode — changes stay saved on this device.</span>
    </div>
  );
};
