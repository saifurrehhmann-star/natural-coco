import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminAnalytics({ context }: AdminPanelProps) {
  const { AdminAnalyticsSettings, customHeadScript, googleAnalyticsId, googleSiteVerification, googleTagManagerId, handleSaveStoreSettings, handleTestTracking, metaPixelId, savingSettings, setCustomHeadScript, setGoogleAnalyticsId, setGoogleSiteVerification, setGoogleTagManagerId, setMetaPixelId, setTiktokPixelId, setTrackingEnabled, testResult, testingTracking, tiktokPixelId, trackingEnabled } = context;
  return (
            <AdminAnalyticsSettings
              googleAnalyticsId={googleAnalyticsId}
              setGoogleAnalyticsId={setGoogleAnalyticsId}
              googleTagManagerId={googleTagManagerId}
              setGoogleTagManagerId={setGoogleTagManagerId}
              googleSiteVerification={googleSiteVerification}
              setGoogleSiteVerification={setGoogleSiteVerification}
              metaPixelId={metaPixelId}
              setMetaPixelId={setMetaPixelId}
              tiktokPixelId={tiktokPixelId}
              setTiktokPixelId={setTiktokPixelId}
              customHeadScript={customHeadScript}
              setCustomHeadScript={setCustomHeadScript}
              trackingEnabled={trackingEnabled}
              setTrackingEnabled={setTrackingEnabled}
              onSave={handleSaveStoreSettings}
              saving={savingSettings}
              onTest={handleTestTracking}
              testing={testingTracking}
              testResult={testResult}
            />
          );
}
