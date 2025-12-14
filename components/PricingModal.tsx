import React from 'react';
import { Button } from './Button';
import { SubscriptionTier } from '../types';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: SubscriptionTier;
  onUpgrade: (tier: SubscriptionTier) => void;
  accentColor?: string;
}

export const PricingModal: React.FC<PricingModalProps> = ({ isOpen, onClose, currentTier, onUpgrade, accentColor = 'indigo' }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onClose}></div>
        <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="sm:flex sm:items-start sm:justify-between">
              <h3 className="text-2xl leading-6 font-bold text-gray-900 dark:text-white" id="modal-title">
                Upgrade your Learning Experience
              </h3>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-500">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {/* Free Tier */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6 relative flex flex-col bg-white dark:bg-gray-800">
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white">Free</h4>
                <p className="mt-4 text-3xl font-extrabold text-gray-900 dark:text-white">$0<span className="text-base font-medium text-gray-500 dark:text-gray-400">/mo</span></p>
                <ul className="mt-6 space-y-4 flex-1">
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-green-500 mr-2">✓</span> Basic Q&A</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-green-500 mr-2">✓</span> Limited daily interactions</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-green-500 mr-2">✓</span> Standard Teaching Style</li>
                </ul>
                <div className="mt-8">
                  <Button 
                    variant="secondary" 
                    className="w-full" 
                    disabled={currentTier === SubscriptionTier.FREE}
                    accentColor={accentColor}
                  >
                    {currentTier === SubscriptionTier.FREE ? 'Current Plan' : 'Downgrade'}
                  </Button>
                </div>
              </div>

              {/* Pro Tier */}
              <div className={`border-2 border-${accentColor}-500 rounded-xl p-6 relative flex flex-col shadow-lg transform scale-105 bg-white dark:bg-gray-800 z-10`}>
                <div className={`absolute top-0 right-0 -mt-2 -mr-2 bg-${accentColor}-500 text-white text-xs px-2 py-1 rounded-full uppercase tracking-wide font-bold shadow-sm`}>
                  Popular
                </div>
                <h4 className={`text-lg font-semibold text-${accentColor}-600 dark:text-${accentColor}-400`}>Pro</h4>
                <p className="mt-4 text-3xl font-extrabold text-gray-900 dark:text-white">$9.99<span className="text-base font-medium text-gray-500 dark:text-gray-400">/mo</span></p>
                <ul className="mt-6 space-y-4 flex-1">
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className={`text-${accentColor}-500 mr-2`}>✓</span> <strong>Unlimited</strong> interactions</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className={`text-${accentColor}-500 mr-2`}>✓</span> <strong>Multimodal</strong> (Image/Code)</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className={`text-${accentColor}-500 mr-2`}>✓</span> <strong>Custom</strong> Learning Plans</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className={`text-${accentColor}-500 mr-2`}>✓</span> Exam Prep Mode</li>
                </ul>
                <div className="mt-8">
                  <Button 
                    variant="primary" 
                    className="w-full"
                    onClick={() => onUpgrade(SubscriptionTier.PRO)}
                    disabled={currentTier === SubscriptionTier.PRO}
                    accentColor={accentColor}
                  >
                    {currentTier === SubscriptionTier.PRO ? 'Current Plan' : 'Start Free Trial'}
                  </Button>
                </div>
              </div>

              {/* Institution Tier */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6 relative flex flex-col bg-gray-50 dark:bg-gray-900">
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white">Institution</h4>
                <p className="mt-4 text-3xl font-extrabold text-gray-900 dark:text-white">Custom</p>
                <ul className="mt-6 space-y-4 flex-1">
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-gray-500 mr-2">✓</span> Bulk Licensing</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-gray-500 mr-2">✓</span> Admin Dashboard</li>
                  <li className="flex text-sm text-gray-600 dark:text-gray-300"><span className="text-gray-500 mr-2">✓</span> SSO Integration</li>
                </ul>
                <div className="mt-8">
                  <Button variant="ghost" className="w-full" accentColor={accentColor}>Contact Sales</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};