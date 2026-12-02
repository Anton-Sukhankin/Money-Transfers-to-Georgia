export default {
  framework: '@storybook/react-vite',
  features: { viewport: false },
  stories: process.env.STORYBOOK_LEGACY === '1'
    ? ['../catalog/{Foundations,Primitives,Comparison,Reference,Specimens,StateVariants,Surfaces}.stories.jsx']
    : ['../catalog/Paper*.stories.jsx'],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
};
