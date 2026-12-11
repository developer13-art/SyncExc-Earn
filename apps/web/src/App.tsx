import { ToastProvider } from './components/ui/Toast';
import AppRouter from './routes/router';

export default function App() {
  return (
    <ToastProvider>
      <AppRouter />
    </ToastProvider>
  );
}