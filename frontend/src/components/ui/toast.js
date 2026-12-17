import toast from "react-hot-toast";

// One import for the whole team:  import { notify } from '../components/ui/toast'
export const notify = {
  success: (message) => toast.success(message),
  error: (message) => toast.error(message),
  info: (message) => toast(message),
};
