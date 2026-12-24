import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthForm from '../components/AuthForm';
import toast from 'react-hot-toast';
import { errorText } from '../lib/api';

export default function Signup() {
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (mail, password) => {
    setLoading(true);
    try {
      await signup(mail, password);
      toast.success('Account created');
      navigate('/');
    } catch (err) {
      toast.error(errorText(err, 'Signup failed'));
    } finally {
      setLoading(false);
    }
  };

  return <AuthForm mode="signup" onSubmit={handleSubmit} loading={loading} />;
}
