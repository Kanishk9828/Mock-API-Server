import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthForm from '../components/AuthForm';
import toast from 'react-hot-toast';
import { errorText } from '../lib/api';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (mail, password) => {
    setLoading(true);
    try {
      await login(mail, password);
      toast.success('Logged in');
      navigate('/');
    } catch (err) {
      toast.error(errorText(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return <AuthForm mode="login" onSubmit={handleSubmit} loading={loading} />;
}
