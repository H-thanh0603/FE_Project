import { useState } from 'react';
import { useSubscribeNewsletterMutation } from '../services/homepageService';
import { isEmail } from '../utils/validators';

/**
 * Luồng đăng ký nhận ưu đãi dùng chung cho Newsletter trang chủ và Footer.
 * Gửi email đã chuẩn hóa tới fake API, chống trùng ở mock DB và trả mã ưu đãi.
 */
export default function useNewsletterSubscription(source) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [subscribe, { isLoading }] = useSubscribeNewsletterMutation();

  const handleEmailChange = (value) => {
    setEmail(value);
    if (error) setError('');
    if (result) setResult(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isLoading) return null;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || normalizedEmail.length > 254 || !isEmail(normalizedEmail)) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return null;
    }

    setError('');
    setResult(null);
    try {
      const response = await subscribe({ email: normalizedEmail, source }).unwrap();
      setResult(response);
      setEmail('');
      return response;
    } catch (requestError) {
      setError(
        requestError?.data?.error ||
          'Không thể đăng ký nhận ưu đãi lúc này. Vui lòng thử lại.',
      );
      return null;
    }
  };

  return {
    email,
    error,
    result,
    isLoading,
    handleEmailChange,
    handleSubmit,
  };
}
