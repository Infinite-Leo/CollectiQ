import React from 'react';
import { Printer, Share2, Check, X, ShieldCheck, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

export default function ReceiptModal({
    isOpen,
    onClose,
    receipt,
    receiptNumber: propReceiptNumber,
    donorName: propDonorName,
    donorPhone: propDonorPhone,
    amount: propAmount,
    paymentMode: propPaymentMode,
    paymentStatus: propPaymentStatus,
    collectorName: propCollectorName,
    date: propDate,
    campaignName: propCampaignName,
    clubName: propClubName,
}) {
    if (!isOpen) return null;

    // Resolve props with fallback to `receipt` object or defaults
    const receiptNumber = receipt?.receipt_number || receipt?.receiptNumber || receipt?.receipt || propReceiptNumber || 'DP26-000184';
    const donorName = receipt?.donor_name || receipt?.donorName || receipt?.donor || propDonorName || 'Valued Contributor';
    const donorPhone = receipt?.donor_phone || receipt?.donorPhone || receipt?.phone || propDonorPhone || '';
    const amount = receipt?.amount !== undefined ? receipt.amount : (propAmount !== undefined ? propAmount : 1000);
    const paymentMode = (receipt?.payment_mode || receipt?.paymentMode || receipt?.mode || propPaymentMode || 'CASH').toUpperCase();
    const rawStatus = (receipt?.payment_status || receipt?.paymentStatus || receipt?.status || propPaymentStatus || 'PAID').toUpperCase();

    // Normalize status into 'PAID' | 'PARTIAL' | 'PENDING'
    const isPending = rawStatus === 'PENDING' || rawStatus === 'DUE' || rawStatus === 'UNPAID';
    const isPartial = rawStatus === 'PARTIAL';
    const isPaid = !isPending && !isPartial;
    const paymentStatus = isPending ? 'PENDING' : isPartial ? 'PARTIAL' : 'PAID';

    const { activeFestival } = useI18n();
    const collectorName = receipt?.collector_name || receipt?.collectorName || receipt?.collector || propCollectorName || 'Sayan Das';
    const date = receipt?.date || propDate || new Date().toLocaleString('en-IN');
    const campaignName = receipt?.campaign_name || receipt?.campaignName || propCampaignName || activeFestival || 'Durga Puja 2026';
    const clubName = receipt?.club_name || receipt?.clubName || propClubName || 'Salt Lake Community Club';

    const formattedAmount = Number(amount || 0).toLocaleString('en-IN');

    // Status display config
    const statusConfig = {
        PAID: {
            label: 'PAID (FULL PAYMENT)',
            badgeBg: '#ECFDF5',
            badgeColor: '#047857',
            badgeBorder: '#A7F3D0',
            amountColor: '#047857',
            bannerTitle: 'Amount Received',
            icon: CheckCircle2,
        },
        PARTIAL: {
            label: 'PARTIAL / ADVANCE',
            badgeBg: '#FFFBEB',
            badgeColor: '#B45309',
            badgeBorder: '#FDE68A',
            amountColor: '#D97706',
            bannerTitle: 'Partial Amount Received',
            icon: AlertTriangle,
        },
        PENDING: {
            label: 'PENDING / PROMISED',
            badgeBg: '#FEF2F2',
            badgeColor: '#B91C1C',
            badgeBorder: '#FECACA',
            amountColor: '#DC2626',
            bannerTitle: 'Pledged / Due Amount',
            icon: Clock,
        },
    };

    const currentStatusUI = statusConfig[paymentStatus];
    const StatusIcon = currentStatusUI.icon;

    // Handle WhatsApp Share
    const handleWhatsAppShare = () => {
        const statusNote = isPending
            ? `Status: *PENDING / DUE* (Pledge recorded for festival collection)\n`
            : isPartial
                ? `Status: *PARTIAL PAYMENT* (Advance received)\n`
                : `Status: *PAID (CLEARED)*\n`;

        const text = encodeURIComponent(
            `🧾 *CollectiQ Digital Receipt*\n` +
            `*${clubName} — ${campaignName}*\n\n` +
            `Receipt No: *${receiptNumber}*\n` +
            `Donor: ${donorName}\n` +
            `Amount: *₹${formattedAmount}*\n` +
            `Payment: ${paymentMode}\n` +
            statusNote +
            `Date: ${date}\n` +
            `Collected By: ${collectorName}\n\n` +
            (isPending
                ? `Thank you for your pledge towards the community festival!`
                : `Thank you for your valuable contribution to the community festival!`)
        );
        const url = donorPhone
            ? `https://wa.me/91${donorPhone.replace(/[^0-9]/g, '').slice(-10)}?text=${text}`
            : `https://wa.me/?text=${text}`;
        window.open(url, '_blank');
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.75)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: '16px',
            }}
        >
            <div
                className="receipt-modal-container"
                style={{
                    backgroundColor: '#FFFFFF',
                    color: '#111827',
                    borderRadius: '16px',
                    maxWidth: '460px',
                    width: '100%',
                    padding: '28px',
                    boxShadow: '0 25px 50px rgba(0,0,0,0.4)',
                    position: 'relative',
                    fontFamily: 'Inter, system-ui, sans-serif',
                }}
            >
                {/* Close button */}
                <button
                    onClick={onClose}
                    type="button"
                    style={{
                        position: 'absolute',
                        top: '16px',
                        right: '16px',
                        background: 'none',
                        border: 'none',
                        color: '#6B7280',
                        cursor: 'pointer',
                    }}
                >
                    <X size={20} />
                </button>

                {/* Receipt Printable Area */}
                <div id="printable-receipt" style={{ padding: '8px 4px' }}>
                    <div style={{ textAlign: 'center', borderBottom: '2px dashed #E5E7EB', paddingBottom: '16px', marginBottom: '16px' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', color: '#6B7280', textTransform: 'uppercase' }}>
                            Official Donation Receipt
                        </div>
                        <h2 style={{ margin: '4px 0', fontSize: '1.35rem', fontWeight: 800, color: '#111827' }}>
                            {clubName}
                        </h2>
                        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#B45309' }}>
                            {campaignName}
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px', fontSize: '0.85rem', color: '#4B5563' }}>
                        <div>
                            <span>Receipt: </span>
                            <strong style={{ color: '#111827', fontFamily: 'monospace', fontSize: '0.95rem' }}>{receiptNumber}</strong>
                        </div>
                        <div>
                            <span>{date}</span>
                        </div>
                    </div>

                    {/* Amount Box */}
                    <div
                        style={{
                            backgroundColor: '#F9FAFB',
                            border: '1px solid #E5E7EB',
                            borderRadius: '12px',
                            padding: '16px',
                            textAlign: 'center',
                            marginBottom: '20px',
                        }}
                    >
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>
                            {currentStatusUI.bannerTitle}
                        </span>
                        <div style={{ fontSize: '2.25rem', fontWeight: 900, color: currentStatusUI.amountColor, marginTop: '2px' }}>
                            ₹ {formattedAmount}
                        </div>
                    </div>

                    {/* Ledger Rows */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem', marginBottom: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F3F4F6', paddingBottom: '6px' }}>
                            <span style={{ color: '#6B7280' }}>Received / Pledged By:</span>
                            <strong style={{ color: '#111827' }}>{donorName}</strong>
                        </div>
                        {donorPhone && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F3F4F6', paddingBottom: '6px' }}>
                                <span style={{ color: '#6B7280' }}>Mobile:</span>
                                <span style={{ color: '#111827' }}>{donorPhone}</span>
                            </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F3F4F6', paddingBottom: '6px' }}>
                            <span style={{ color: '#6B7280' }}>Payment Mode:</span>
                            <span style={{ fontWeight: 600, color: '#111827' }}>{paymentMode}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F3F4F6', paddingBottom: '6px', alignItems: 'center' }}>
                            <span style={{ color: '#6B7280' }}>Status:</span>
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontWeight: 700,
                                    fontSize: '0.75rem',
                                    padding: '3px 10px',
                                    borderRadius: '6px',
                                    backgroundColor: currentStatusUI.badgeBg,
                                    color: currentStatusUI.badgeColor,
                                    border: `1px solid ${currentStatusUI.badgeBorder}`,
                                }}
                            >
                                <StatusIcon size={12} strokeWidth={2.5} />
                                {currentStatusUI.label}
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px' }}>
                            <span style={{ color: '#6B7280' }}>Collector / Cashier:</span>
                            <span style={{ color: '#111827' }}>{collectorName}</span>
                        </div>
                    </div>

                    <div style={{ borderTop: '2px dashed #E5E7EB', paddingTop: '12px', textAlign: 'center', fontSize: '0.75rem', color: '#6B7280' }}>
                        Digitally recorded in CollectiQ • Authenticated community register entry
                    </div>
                </div>

                {/* Actions - No print styles for buttons */}
                <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                            onClick={handleWhatsAppShare}
                            type="button"
                            style={{
                                flex: 1,
                                minHeight: '46px',
                                backgroundColor: '#25D366',
                                border: 'none',
                                borderRadius: '10px',
                                color: '#FFFFFF',
                                fontSize: '0.95rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                cursor: 'pointer',
                            }}
                        >
                            <Share2 size={18} /> WhatsApp
                        </button>

                        <button
                            onClick={handlePrint}
                            type="button"
                            style={{
                                flex: 1,
                                minHeight: '46px',
                                backgroundColor: '#111827',
                                border: 'none',
                                borderRadius: '10px',
                                color: '#FFFFFF',
                                fontSize: '0.95rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                cursor: 'pointer',
                            }}
                        >
                            <Printer size={18} /> Print
                        </button>
                    </div>

                    <button
                        onClick={onClose}
                        type="button"
                        style={{
                            minHeight: '44px',
                            backgroundColor: '#F3F4F6',
                            border: '1px solid #E5E7EB',
                            borderRadius: '10px',
                            color: '#374151',
                            fontSize: '0.925rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
}

