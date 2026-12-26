import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../common/Modal/Modal';
import {
  DEMO_BANK_ACCOUNT,
  ONLINE_PAYMENT_METHODS,
  PAYMENT_METHOD_IDS,
  buildVietQrUrl,
  getPaymentMethod,
} from '../../../services/paymentService';
import formatPrice from '../../../utils/formatPrice';
import './PaymentSandboxModal.css';

const PROCESS_DELAY_MS = 650;

const VNPAY_CHANNELS = [
  { id: 'qr', label: 'VNPAY-QR' },
  { id: 'atm', label: 'Thẻ nội địa / ATM' },
  { id: 'intl', label: 'Thẻ quốc tế' },
];

const VNPAY_BANKS = [
  { code: 'VCB', name: 'Vietcombank', color: '#006837' },
  { code: 'TCB', name: 'Techcombank', color: '#ed1c24' },
  { code: 'BIDV', name: 'BIDV', color: '#005b96' },
  { code: 'MB', name: 'MB Bank', color: '#141ed2' },
  { code: 'ACB', name: 'ACB', color: '#0066b3' },
  { code: 'CTG', name: 'VietinBank', color: '#0054a6' },
  { code: 'STB', name: 'Sacombank', color: '#00529b' },
  { code: 'VPB', name: 'VPBank', color: '#008c45' },
];

const INTL_CARDS = [
  { code: 'VISA', name: 'VISA', note: 'Thẻ tín dụng / ghi nợ quốc tế', color: '#1a1f71' },
  { code: 'MASTERCARD', name: 'Mastercard', note: 'Thẻ tín dụng / ghi nợ quốc tế', color: '#eb001b' },
  { code: 'JCB', name: 'JCB', note: 'Thẻ thanh toán quốc tế JCB', color: '#007bc1' },
];

function formatCountdown(msRemaining) {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function PaymentSandboxModal({
  isOpen,
  onClose,
  methodId,
  onMethodChange,
  allowMethodSwitch = false,
  amount,
  referenceCode,
  expiresAt = null,
  allowPending = false,
  isSubmitting = false,
  onResult,
}) {
  const method = getPaymentMethod(methodId) ?? ONLINE_PAYMENT_METHODS[0];
  const [processingResult, setProcessingResult] = useState(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [vnpayChannel, setVnpayChannel] = useState('qr');
  const [selectedBank, setSelectedBank] = useState('VCB');
  const [selectedCard, setSelectedCard] = useState('VISA');
  const [now, setNow] = useState(() => Date.now());
  const timerRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setProcessingResult(null);
      setQrFailed(false);
      setCopiedField('');
      return undefined;
    }
    setNow(Date.now());
    if (!expiresAt) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, expiresAt]);

  useEffect(() => {
    setQrFailed(false);
  }, [methodId, amount, referenceCode]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
  }, []);

  const qrUrl = useMemo(
    () => buildVietQrUrl({ amount, addInfo: referenceCode }),
    [amount, referenceCode],
  );

  const msRemaining = expiresAt ? Math.max(0, expiresAt - now) : null;
  const isExpired = expiresAt !== null && msRemaining === 0;
  const isBusy = isSubmitting || processingResult !== null;

  const handleCopy = async (field, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(field);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedField(''), 1800);
    } catch {
      setCopiedField('');
    }
  };

  const triggerResult = (result) => {
    if (isBusy || (isExpired && result === 'success')) return;
    setProcessingResult(result);
    timerRef.current = window.setTimeout(async () => {
      try {
        await onResult(result, method.id);
      } finally {
        setProcessingResult(null);
      }
    }, PROCESS_DELAY_MS);
  };

  const handleClose = () => {
    if (isBusy) return;
    onClose();
  };

  const isBankTransfer = method.id === PAYMENT_METHOD_IDS.BANK_TRANSFER;
  const isVnpay = method.id === PAYMENT_METHOD_IDS.VNPAY;
  const isMomo = method.id === PAYMENT_METHOD_IDS.MOMO;
  const activeBank = VNPAY_BANKS.find((bank) => bank.code === selectedBank) ?? VNPAY_BANKS[0];
  const activeCard = INTL_CARDS.find((card) => card.code === selectedCard) ?? INTL_CARDS[0];
  const brandClass = isMomo
    ? 'payment-sandbox-badge--momo'
    : isVnpay
      ? 'payment-sandbox-badge--vnpay'
      : 'payment-sandbox-badge--bank';
  const modalTitle = isBankTransfer
    ? 'Chuyển Khoản VietQR'
    : isVnpay
      ? 'Cổng Thanh Toán VNPay'
      : 'Thanh Toán Ví MoMo';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={modalTitle}
      className="payment-sandbox-modal"
    >
      <div className="payment-sandbox">
        <div className="payment-sandbox-head">
          <span className={`payment-sandbox-badge ${brandClass}`}>
            {method.shortName}
          </span>
          <span className="payment-sandbox-env">
            <span className="icon" aria-hidden="true">lock</span>
            Kết nối bảo mật SSL
          </span>
          {expiresAt !== null && (
            <span className={`payment-sandbox-timer${isExpired ? ' is-expired' : ''}`}>
              <span className="icon" aria-hidden="true">schedule</span>
              {isExpired ? 'Hết hạn giữ hàng' : formatCountdown(msRemaining)}
            </span>
          )}
        </div>

        {allowMethodSwitch && onMethodChange && (
          <div className="payment-sandbox-switcher" role="group" aria-label="Chọn kênh thanh toán online">
            {ONLINE_PAYMENT_METHODS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`payment-sandbox-switch-btn${option.id === method.id ? ' active' : ''}`}
                disabled={isBusy}
                onClick={() => onMethodChange(option.id)}
              >
                {option.shortName}
              </button>
            ))}
          </div>
        )}

        <div className="payment-sandbox-amount-box">
          <div>
            <span className="payment-sandbox-label">Số tiền thanh toán</span>
            <strong className="payment-sandbox-amount">{formatPrice(amount)}</strong>
          </div>
          <div className="payment-sandbox-ref">
            <span className="payment-sandbox-label">Mã tham chiếu</span>
            <strong>{referenceCode}</strong>
          </div>
        </div>

        {isBankTransfer ? (
          <div className="payment-sandbox-qr-grid">
            <div className="payment-sandbox-qr-frame">
              {qrFailed ? (
                <div className="payment-sandbox-qr-fallback">
                  <span className="icon" aria-hidden="true">qr_code_2</span>
                  <span>Không tải được ảnh VietQR khi offline. Dùng thông tin bên cạnh để đối chiếu.</span>
                </div>
              ) : (
                <img
                  src={qrUrl}
                  alt={`Mã VietQR thanh toán ${formatPrice(amount)} cho ${referenceCode}`}
                  onError={() => setQrFailed(true)}
                />
              )}
            </div>

            <div className="payment-sandbox-bank-info">
              <div className="payment-sandbox-info-row">
                <div>
                  <span className="payment-sandbox-label">Ngân hàng</span>
                  <strong>{DEMO_BANK_ACCOUNT.bankName}</strong>
                </div>
              </div>
              <div className="payment-sandbox-info-row">
                <div>
                  <span className="payment-sandbox-label">Số tài khoản</span>
                  <strong>{DEMO_BANK_ACCOUNT.accountNumber}</strong>
                </div>
                <button
                  type="button"
                  className="payment-sandbox-copy"
                  onClick={() => handleCopy('account', DEMO_BANK_ACCOUNT.accountNumber)}
                >
                  {copiedField === 'account' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
              <div className="payment-sandbox-info-row">
                <div>
                  <span className="payment-sandbox-label">Chủ tài khoản</span>
                  <strong>{DEMO_BANK_ACCOUNT.accountName}</strong>
                </div>
              </div>
              <div className="payment-sandbox-info-row">
                <div>
                  <span className="payment-sandbox-label">Số tiền</span>
                  <strong>{formatPrice(amount)}</strong>
                </div>
                <button
                  type="button"
                  className="payment-sandbox-copy"
                  onClick={() => handleCopy('amount', Math.round(Number(amount) || 0))}
                >
                  {copiedField === 'amount' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
              <div className="payment-sandbox-info-row">
                <div>
                  <span className="payment-sandbox-label">Nội dung chuyển khoản</span>
                  <strong>{referenceCode}</strong>
                </div>
                <button
                  type="button"
                  className="payment-sandbox-copy"
                  onClick={() => handleCopy('memo', referenceCode)}
                >
                  {copiedField === 'memo' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
            </div>
          </div>
        ) : isVnpay ? (
          <div className="payment-vnpay">
            <div className="payment-vnpay-tabs" role="tablist" aria-label="Phương thức VNPay">
              {VNPAY_CHANNELS.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  role="tab"
                  aria-selected={vnpayChannel === channel.id}
                  className={`payment-vnpay-tab${vnpayChannel === channel.id ? ' active' : ''}`}
                  disabled={isBusy}
                  onClick={() => setVnpayChannel(channel.id)}
                >
                  {channel.label}
                </button>
              ))}
            </div>

            {vnpayChannel === 'qr' && (
              <div className="payment-sandbox-qr-grid">
                <div className="payment-sandbox-qr-frame payment-sandbox-qr-frame--vnpay">
                  {qrFailed ? (
                    <div className="payment-sandbox-qr-fallback">
                      <span className="icon" aria-hidden="true">qr_code_2</span>
                      <span>Không tải được mã VNPAY-QR khi offline.</span>
                    </div>
                  ) : (
                    <img
                      src={qrUrl}
                      alt={`Mã VNPAY-QR thanh toán ${formatPrice(amount)}`}
                      onError={() => setQrFailed(true)}
                    />
                  )}
                </div>
                <div className="payment-sandbox-bank-info">
                  <div className="payment-sandbox-info-row">
                    <span className="payment-sandbox-label">Đơn vị chấp nhận</span>
                    <strong>KINETIC Shoes</strong>
                  </div>
                  <div className="payment-sandbox-info-row">
                    <span className="payment-sandbox-label">Mã đơn / Tham chiếu</span>
                    <strong>{referenceCode}</strong>
                  </div>
                  <div className="payment-sandbox-info-row">
                    <span className="payment-sandbox-label">Phí giao dịch</span>
                    <strong>Miễn phí</strong>
                  </div>
                  <ol className="payment-steps-list">
                    <li>Mở ứng dụng ngân hàng hỗ trợ <strong>VNPAY-QR</strong>.</li>
                    <li>Chọn tính năng quét mã và hướng camera vào mã QR.</li>
                    <li>Kiểm tra số tiền và bấm xác nhận thanh toán.</li>
                  </ol>
                </div>
              </div>
            )}

            {vnpayChannel === 'atm' && (
              <div className="payment-vnpay-panel">
                <p className="payment-vnpay-panel-title">Chọn ngân hàng thanh toán</p>
                <div className="payment-bank-grid">
                  {VNPAY_BANKS.map((bank) => (
                    <button
                      key={bank.code}
                      type="button"
                      className={`payment-bank-tile${selectedBank === bank.code ? ' active' : ''}`}
                      disabled={isBusy}
                      onClick={() => setSelectedBank(bank.code)}
                    >
                      <span
                        className="payment-bank-code"
                        style={{ color: bank.color }}
                      >
                        {bank.code}
                      </span>
                      <span className="payment-bank-name">{bank.name}</span>
                    </button>
                  ))}
                </div>
                <p className="payment-sandbox-note">
                  Ngân hàng đã chọn: <strong>{activeBank.name}</strong> · Phí giao dịch: <strong>Miễn phí</strong>. Bấm &ldquo;Xác nhận thanh toán&rdquo; để hoàn tất xác thực qua cổng VNPay.
                </p>
              </div>
            )}

            {vnpayChannel === 'intl' && (
              <div className="payment-vnpay-panel">
                <p className="payment-vnpay-panel-title">Chọn loại thẻ thanh toán quốc tế</p>
                <div className="payment-card-list">
                  {INTL_CARDS.map((card) => (
                    <button
                      key={card.code}
                      type="button"
                      className={`payment-card-option${selectedCard === card.code ? ' active' : ''}`}
                      disabled={isBusy}
                      onClick={() => setSelectedCard(card.code)}
                    >
                      <strong style={{ color: card.color }}>{card.name}</strong>
                      <span>{card.note}</span>
                    </button>
                  ))}
                </div>
                <p className="payment-sandbox-note">
                  Loại thẻ đã chọn: <strong>{activeCard.name}</strong> · Hỗ trợ xác thực 3D Secure. Bấm &ldquo;Xác nhận thanh toán&rdquo; để tiếp tục.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="payment-sandbox-qr-grid">
            <div className="payment-sandbox-qr-frame payment-sandbox-qr-frame--momo">
              {qrFailed ? (
                <div className="payment-sandbox-qr-fallback">
                  <span className="icon" aria-hidden="true">qr_code_2</span>
                  <span>Không tải được mã QR MoMo khi offline.</span>
                </div>
              ) : (
                <img
                  src={qrUrl}
                  alt={`Mã QR ví MoMo thanh toán ${formatPrice(amount)}`}
                  onError={() => setQrFailed(true)}
                />
              )}
            </div>
            <div className="payment-sandbox-bank-info">
              <div className="payment-sandbox-info-row">
                <span className="payment-sandbox-label">Đơn vị chấp nhận</span>
                <strong>KINETIC Shoes</strong>
              </div>
              <div className="payment-sandbox-info-row">
                <span className="payment-sandbox-label">Ví thanh toán</span>
                <strong>MoMo</strong>
              </div>
              <div className="payment-sandbox-info-row">
                <span className="payment-sandbox-label">Phí giao dịch</span>
                <strong>Miễn phí</strong>
              </div>
              <ol className="payment-steps-list">
                <li>Mở ứng dụng <strong>MoMo</strong> trên điện thoại.</li>
                <li>Chọn <strong>Quét Mã</strong> và hướng camera vào mã QR bên cạnh.</li>
                <li>Xác nhận số tiền <strong>{formatPrice(amount)}</strong> để hoàn tất.</li>
              </ol>
            </div>
          </div>
        )}

        {isBusy && (
          <div className="payment-sandbox-processing" role="status">
            <span className="payment-sandbox-spinner" aria-hidden="true" />
            <span>
              {processingResult === 'failed'
                ? 'Giao dịch chưa hoàn tất, đang cập nhật trạng thái đơn...'
                : processingResult === 'pending'
                  ? 'Đang lưu đơn hàng ở trạng thái chờ thanh toán...'
                  : 'Đang xác minh giao dịch với cổng thanh toán...'}
            </span>
          </div>
        )}

        <div className="payment-sandbox-actions">
          <button
            type="button"
            className="btn btn--red"
            disabled={isBusy || isExpired}
            onClick={() => triggerResult('success')}
          >
            {isBankTransfer ? 'Tôi đã chuyển khoản' : 'Xác nhận thanh toán'}
          </button>
          <button
            type="button"
            className="btn btn--outline"
            disabled={isBusy}
            onClick={() => triggerResult('failed')}
          >
            Hủy giao dịch
          </button>
          {allowPending && (
            <button
              type="button"
              className="btn btn--light"
              disabled={isBusy}
              onClick={() => triggerResult('pending')}
            >
              Thanh toán sau
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
