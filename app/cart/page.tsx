'use client';

import { useLocale } from '@/components/locale-provider';

import { useEffect, useState, useRef } from 'react';
import { requiresAdvance, bkashAvailable, bkashNumber as BKASH_NUMBER } from '@/lib/cart/payment-policy';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';
import { useCart } from '@/lib/cart/cart-context';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { SafeImage } from '@/components/ui/safe-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { DEFAULT_SIZE_OPTIONS, parseSizeChart } from '@/lib/utils/size-chart';
import {
  Trash2,
  AlertCircle,
  ShoppingBag,
  Minus,
  Plus,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const SHIPPING_INSIDE_DHAKA = 60;
const SHIPPING_OUTSIDE_DHAKA = 120;
const isClothingCategory = (name?: string | null, slug?: string | null) => {
  const hay = `${name || ''} ${slug || ''}`.toLowerCase();
  const isGender = /\b(men|mens|man|mans|women|womens|woman|female|male)\b/i.test(hay);
  const isClothing = /\b(cloth|clothing|apparel|fashion|wear)\b/i.test(hay);
  return isGender && isClothing;
};

const fmtBDT = (n: number) => `৳${(n || 0).toLocaleString('en-BD')}`;

function normalizePhone(raw: string) {
  const digits = (raw || '').replace(/\D+/g, '');
  if (digits.startsWith('8801') && digits.length >= 13) return '0' + digits.slice(2, 13);
  if (digits.startsWith('01') && digits.length >= 11) return digits.slice(0, 11);
  return digits;
}

function isValidBDPhone(raw: string) {
  return /^01\d{9}$/.test(normalizePhone(raw));
}

function SkeletonLine({ className = '' }: { className?: string }) {
  return <div className={`h-4 rounded bg-gray-100 animate-pulse ${className}`} />;
}

const EMPTY_ADDRESS_PLACEHOLDER = 'N/A';

export default function CartPage() {
  const { t, language } = useLocale();
  const { user, profile, refreshProfile, loading: authLoading } = useAuth();
  const { items, removeItem, updateQuantity, updateItemSize, subtotal, clearCart, loading: cartLoading } = useCart();
  const router = useRouter();
  const { toast } = useToast();

  const [deliveryLocation, setDeliveryLocation] = useState<'inside' | 'outside'>('inside');

  // Shipping speed selection removed (always standard)
  const shippingSpeed: 'standard' = 'standard';

  const [preferredPayment, setPaymentMethod] = useState<'cod' | 'bkash'>('cod');
  const [trxId, setTrxId] = useState('');

  // ✅ Guest checkout (saved locally for next time)
  const [guestFullName, setGuestFullName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestAddress, setGuestAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');

  const submitting = useRef(false);
  const [remember, setRemember] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [showCheckoutForm, setShowCheckoutForm] = useState(false);

  useEffect(() => {
    if (user) refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (user) return;
    try {
      const raw = localStorage.getItem('guest_checkout');
      if (!raw) return;
      setRemember(true);
      const saved = JSON.parse(raw || '{}');
      setGuestFullName(saved.full_name || '');
      setGuestPhone(saved.phone || '');
      setGuestAddress(saved.address || '');
    } catch {
      // ignore
    }
  }, [user]);

  const baseShipping = deliveryLocation === 'inside' ? SHIPPING_INSIDE_DHAKA : SHIPPING_OUTSIDE_DHAKA;
  const shippingCost = baseShipping;
  const total = Math.max(0, subtotal) + shippingCost;

  const advance = requiresAdvance(items.map(({product,quantity}) => ({
    category: product?.category_name, price: Number(product?.price), quantity,
  })));
  const paymentMethod = advance ? 'bkash' : preferredPayment;
  const dueNow = advance ? shippingCost : paymentMethod === 'bkash' ? total : 0;
  const hasPhone = !!profile?.phone;
  // @ts-ignore
  const hasAddress = !!profile?.address;
  const isProfileComplete = hasPhone && hasAddress;

  const guestNameOk = !!guestFullName.trim();
  const guestPhoneOk = isValidBDPhone(guestPhone);
  const guestAddressOk = !!guestAddress.trim();
  const isGuestComplete = guestNameOk && guestPhoneOk && guestAddressOk;

  const cartCount = items.length;
  const missingSize = items.some(
    (item) =>
      isClothingCategory(item.product?.category_name, item.product?.category_slug) && !String(item.size || '').trim()
  );

  const isTrxOk = paymentMethod !== 'bkash' || (bkashAvailable && /^[A-Za-z0-9]{6,32}$/.test(trxId.trim()));
  const canCheckout =
    cartCount > 0 && !isPlacingOrder && !missingSize && isTrxOk && (user ? isProfileComplete : isGuestComplete);
  const infoReady = user ? isProfileComplete : isGuestComplete;

  const handleConfirmOrder = async () => {
    if (missingSize) {
      toast({
        title: t("Size required"),
        description: t("Please select a size for each clothing item before placing the order."),
        variant: 'destructive',
      });
      return;
    }

    if (paymentMethod === 'bkash' && !trxId.trim()) {
      toast({
        title: t("TRX ID required"),
        description: t("Please enter your bKash transaction (TRX) ID to confirm the order."),
        variant: 'destructive',
      });
      return;
    }

    // ✅ Validate required info
    if (user) {
      const finalPhone = profile?.phone;
      // @ts-ignore
      const finalAddress = profile?.address;

      if (!finalPhone) {
        toast({
          title: t("Phone Missing"),
          description: t("Please add your phone number in your Profile."),
          variant: 'destructive',
        });
        return;
      }
      if (!finalAddress) {
        toast({
          title: t("Address Missing"),
          description: t("Please add your address in your Profile."),
          variant: 'destructive',
        });
        return;
      }
    } else {
      if (!guestFullName.trim()) {
        toast({
          title: t("Name missing"),
          description: t("Please enter your full name to place the order."),
          variant: 'destructive',
        });
        return;
      }
      if (!guestPhoneOk) {
        toast({
          title: t("Invalid phone"),
          description: t("Please enter a valid Bangladesh phone number (e.g. 01XXXXXXXXX)."),
          variant: 'destructive',
        });
        return;
      }
      if (!guestAddress.trim()) {
        toast({
          title: t("Address missing"),
          description: t("Please enter your delivery address."),
          variant: 'destructive',
        });
        return;
      }
    }

    if (submitting.current) return;
    submitting.current = true;
    setIsPlacingOrder(true);

    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;

      const payload = {
        items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity, size: i.size ?? null })),
        deliveryLocation,
        shippingSpeed,
        paymentMethod,
        expectedTotal: total,
        expectedAdvance: dueNow,
        trxId: trxId.trim() || null,
        orderNote: orderNote.trim() || null,
        guest: user
          ? null
          : {
              full_name: guestFullName.trim(),
              phone: normalizePhone(guestPhone),
              division: EMPTY_ADDRESS_PLACEHOLDER,
              district: EMPTY_ADDRESS_PLACEHOLDER,
              city: EMPTY_ADDRESS_PLACEHOLDER,
              road: guestAddress.trim(),
              zip_code: '',
              address: guestAddress.trim(),
            },
      };

      const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([user?.id,payload])));
      const key = 'checkout:' + Array.from(new Uint8Array(fingerprint)).join('-');
      let requestId: string = crypto.randomUUID();
      try {
        requestId = sessionStorage.getItem(key) || requestId;
        sessionStorage.setItem(key, requestId);
      } catch { /* Storage may be unavailable in private browsing. */ }
      const res = await fetch('/api/place-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': requestId,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.message || 'Order failed');

      // Save guest details only with consent.
      if (!user && remember) {
        try {
          localStorage.setItem(
            'guest_checkout',
            JSON.stringify({
              full_name: guestFullName.trim(),
              phone: normalizePhone(guestPhone),
              address: guestAddress.trim(),
            })
          );
        } catch {}
      }

      await clearCart();
      try { sessionStorage.removeItem(key); } catch {}

      // Trigger Invoice Email (non-blocking) for signed-in users
      if (!json.replayed && user?.email && token && json?.orderId) {
        fetch('/api/send-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ orderId: json.orderId }),
        }).catch(() => {});
      }

      toast({ title: t("Order Confirmed!"), description: `Order #${json.orderNumber} placed successfully.` });

      if (user) {
        router.push('/dashboard');
      } else {
        const number = String(json.orderNumber || '');
        try {
          sessionStorage.setItem('track-contact:' + number, normalizePhone(guestPhone));
        } catch {
          // Tracking still works with manual contact entry when storage is disabled.
        }
        router.push(`/track-order?orderNumber=${encodeURIComponent(number)}&success=1`);
      }
    } catch (error: any) {
      console.error(error);
      toast({ title: t("Order Failed"), description: error?.message || 'Order failed', variant: 'destructive' });
    } finally {
      submitting.current = false;
      setIsPlacingOrder(false);
    }
  };

  const cartItemsPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-full bg-white border flex items-center justify-center shadow-sm">
            <ShoppingBag className="h-4 w-4 text-blue-900" />
          </div>
          <div className="text-lg font-semibold text-gray-900">
            {language === "bn" ? `কার্টে ${cartCount}টি পণ্য` : `${cartCount} item${cartCount === 1 ? "" : "s"} in cart`}
          </div>
        </div>
        <Button
          variant="ghost"
          className="h-9 text-red-600 hover:text-red-700 hover:bg-red-50"
          onClick={() => clearCart()}
        >
          {t("Clear cart")}
        </Button>
      </div>

      {/* Cart Items Card */}
      <Card className="shadow-sm">
        <CardHeader className="border-b bg-white">
          <CardTitle className="text-base text-gray-900">{t("Items")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y lg:max-h-[520px] lg:overflow-y-auto">
            {items.map((item) => {
              const price = Number(item.product?.price || 0);
              const lineTotal = price * item.quantity;
              const colorName = String(item.product?.color_name || '').trim();
              const isClothing = isClothingCategory(item.product?.category_name, item.product?.category_slug);
              const sizeChart = parseSizeChart((item.product as any)?.size_chart);
              const sizeOptions = Array.from(
                new Set(sizeChart.length ? sizeChart.map((entry) => entry.size) : DEFAULT_SIZE_OPTIONS)
              );
              const selectedSizeDetails = sizeChart.find((entry) => entry.size === item.size);

              return (
                <div key={item.id} className="p-4 sm:p-5">
                  <div className="flex gap-4">
                    <div className="relative h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
                      {item.product?.images?.[0] ? (
                        <SafeImage
                          src={item.product.images[0]}
                          alt={item.product.name}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-xs text-gray-500">
                          {t("No image")}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate">{item.product?.name}</div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {t("Unit price:")} <span className="font-medium text-gray-700">{fmtBDT(price)}</span>
                          </div>
                          {colorName && (
                            <div className="mt-1 inline-flex items-center gap-2 text-xs text-gray-600">
                              <span className="h-2.5 w-2.5 rounded-full border" style={item.product?.color_hex ? { backgroundColor: item.product.color_hex } : undefined} />
                              {t("Color:")} <span className="font-semibold text-gray-800">{colorName}</span>
                            </div>
                          )}
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-bold text-gray-900">{fmtBDT(lineTotal)}</div>
                          <div className="text-xs text-gray-500">{t("Line total")}</div>
                        </div>
                      </div>

                      {isClothing && (
                        <div className="mt-3">
                          <div className="text-xs font-semibold text-gray-700">{t("Size")}</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {sizeOptions.map((size) => {
                              const active = item.size === size;
                              return (
                                <button
                                  key={size}
                                  type="button"
                                  onClick={() => updateItemSize(item.id, size)}
                                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                    active
                                      ? 'border-blue-700 bg-blue-50 text-blue-900'
                                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                  }`}
                                >
                                  {size}
                                </button>
                              );
                            })}
                          </div>
                          {!item.size && (
                            <div className="mt-1 text-xs text-red-600">{t("Select a size to continue checkout.")}</div>
                          )}
                          {item.size && (
                            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-gray-700">
                              <div className="font-semibold text-blue-900">{t("Measurements for")} {item.size}</div>
                              {selectedSizeDetails?.measurements?.length ? (
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  {selectedSizeDetails.measurements.map((m, idx) => (
                                    <div key={`${m.label}-${idx}`} className="rounded-lg border border-blue-100 bg-white px-3 py-2">
                                      <div className="text-[11px] uppercase tracking-wide text-gray-500">{m.label}</div>
                                      <div className="text-sm font-semibold text-gray-900">{m.value}</div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1 text-xs text-gray-600">{t("Measurements will be provided soon.")}</div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        {/* Quantity control */}
                        <div className="inline-flex items-center rounded-lg border bg-white shadow-sm overflow-hidden">
                          <button
                            className="h-9 w-10 flex items-center justify-center hover:bg-gray-50 disabled:opacity-50"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            aria-label={t("Decrease quantity")}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <div className="h-9 min-w-[44px] px-3 flex items-center justify-center text-sm font-semibold text-gray-900 border-x">
                            {item.quantity}
                          </div>
                          <button
                            className="h-9 w-10 flex items-center justify-center hover:bg-gray-50"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            aria-label={t("Increase quantity")}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => removeItem(item.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t("Remove")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

    </div>
  );


  if (authLoading || cartLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-gray-50 via-white to-gray-50">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md px-6">
            <Card className="shadow-sm">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <SkeletonLine className="w-40" />
                  <div className="h-8 w-8 rounded-full border border-gray-200 bg-white animate-pulse" />
                </div>
                <SkeletonLine className="w-2/3" />
                <div className="space-y-3 pt-2">
                  <div className="flex gap-3">
                    <div className="h-16 w-16 rounded-md border bg-white animate-pulse" />
                    <div className="flex-1 space-y-2">
                      <SkeletonLine className="w-3/4" />
                      <SkeletonLine className="w-1/2" />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="h-16 w-16 rounded-md border bg-white animate-pulse" />
                    <div className="flex-1 space-y-2">
                      <SkeletonLine className="w-2/3" />
                      <SkeletonLine className="w-1/3" />
                    </div>
                  </div>
                </div>
                <div className="pt-2">
                  <div className="h-10 rounded-md bg-gray-100 animate-pulse" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        <Footer />
      </div>
    );
  }


  const renderPaymentSummaryPanel = (idPrefix: string) => (
    <Card className="shadow-sm">
      <CardHeader className="border-b bg-white">
        <CardTitle className="text-base text-gray-900">{t("Payment & Summary")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-5">
        <div className="space-y-3">
          <Label className="text-base font-semibold text-gray-900">{t("Payment method")}</Label>
          {advance && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="status">
            <p>{t("An electronics item costing more than ৳5,000 requires the delivery charge in advance via bKash.")}</p>
            <p className="mt-1 font-semibold">{t("Pay now")} {fmtBDT(shippingCost)} {t("· On delivery")} {fmtBDT(total - shippingCost)}</p>
            {bkashAvailable ? <p>{t("We verify the transaction before shipping.")}</p> :
              <p>{t("Advance payments are currently unavailable.")} <Link className="underline" href="/support">{t("Contact support")}</Link></p>}
          </div>}
          <RadioGroup
            value={paymentMethod}
            onValueChange={(val: 'cod' | 'bkash') => setPaymentMethod(val)}
            className="grid gap-3"
          >
            {!advance && <div
              onClick={() => setPaymentMethod('cod')}
              className={`flex flex-col gap-2 rounded-xl border p-4 cursor-pointer ${
                paymentMethod === 'cod' ? 'border-emerald-500 bg-emerald-50' : 'bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="cod" id={`${idPrefix}-cod`} />
                  <Label htmlFor={`${idPrefix}-cod`} className="cursor-pointer font-semibold text-gray-900">
                    {t("Cash on Delivery (COD)")}
                  </Label>
                </div>
                <span className="text-sm text-gray-600">{t("Cash on Delivery")}</span>
              </div>
              {paymentMethod === 'cod' && (
                <div className="text-sm text-gray-700">{t("Pay with cash when your order is delivered.")}</div>
              )}
            </div>}

            {bkashAvailable && (
              <div
                onClick={() => setPaymentMethod('bkash')}
                className={`flex flex-col gap-3 rounded-xl border p-4 cursor-pointer ${
                  paymentMethod === 'bkash' ? 'border-emerald-500 bg-emerald-50' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <RadioGroupItem value="bkash" id={`${idPrefix}-bkash`} />
                    <Label htmlFor={`${idPrefix}-bkash`} className="cursor-pointer font-semibold text-gray-900">
                      {t("bKash")}
                    </Label>
                  </div>
                  <span className="text-sm text-gray-600">{t("Pay in advance")}</span>
                </div>
                {paymentMethod === 'bkash' && (
                  <div className="space-y-3 rounded-lg border border-emerald-100 bg-white p-3">
                    <div className="text-sm font-semibold text-gray-900">
                      {t("Send")} {fmtBDT(dueNow)} {t("via bKash to")} <span className="font-bold">{BKASH_NUMBER}</span>
                    </div>
                    <div className="text-xs text-gray-600">{t("Enter the bKash transaction ID after sending payment.")}</div>
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-gray-900">TRX ID</Label>
                      <Input
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        placeholder={t("Enter transaction ID")}
                      />
                      {!isTrxOk && (
                        <div className="text-xs text-red-600">{t("Enter the TRX ID so we can verify payment.")}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </RadioGroup>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>{t("Subtotal")}</span>
            <span className="font-semibold">{fmtBDT(subtotal)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>{t("Shipping")}</span>
            <span className="font-semibold">{fmtBDT(shippingCost)}</span>
          </div>
          <Separator />
          <div className="flex justify-between text-lg font-bold text-gray-900">
            <span>{t("Total")}</span>
            <span>{fmtBDT(total)}</span>
          </div>
        </div>

        {!infoReady && <div className="text-xs text-red-600">{t("Please fill in name, phone, and address to continue.")}</div>}
        {bkashAvailable && paymentMethod === 'bkash' && !isTrxOk && (
          <div className="text-xs text-red-600">{t("Please provide the bKash TRX ID to continue.")}</div>
        )}

        <Button
          className="w-full bg-blue-900 hover:bg-blue-800 h-10 sm:h-11 text-sm sm:text-base"
          onClick={handleConfirmOrder}
          disabled={!canCheckout}
        >
          {isPlacingOrder ? t("Processing...") : t("Confirm Order")}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6 py-10 flex-1">
        {items.length === 0 ? (
          <Card className="shadow-sm">
            <CardContent className="p-10 text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center">
                <ShoppingBag className="h-6 w-6 text-blue-900" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900">{t("Your cart is empty")}</h2>
              <p className="text-sm text-gray-600">{t("Browse products and add items to continue to checkout.")}</p>
              <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-sm mx-auto">
                <Link href="/products" className="w-full sm:w-auto">
                  <Button className="w-full bg-blue-900 hover:bg-blue-800">{t("Start Shopping")}</Button>
                </Link>
                <Link href="/" className="w-full sm:w-auto">
                  <Button variant="outline" className="w-full">{t("Back to Home")}</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : !showCheckoutForm ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8">
            <div>{cartItemsPanel}</div>
            <div className="lg:sticky lg:top-24 lg:self-start space-y-4">
              <Card className="shadow-sm">
                <CardHeader className="border-b bg-white">
                  <CardTitle className="text-base text-gray-900">{t("Order Summary")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-5">
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{t("Subtotal (")}{items.length} {t("items)")}</span>
                    <span className="font-semibold text-gray-900">{fmtBDT(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{t("Shipping")}</span>
                    <span className="font-semibold">{t("Calculated at checkout")}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-2xl font-bold text-gray-900">
                    <span>{t("Total")}</span>
                    <span>{fmtBDT(subtotal)}</span>
                  </div>
                  <Button className="w-full h-10 sm:h-12 bg-gray-900 hover:bg-black text-white text-sm sm:text-base" onClick={() => setShowCheckoutForm(true)}>
                    {t("Place Order")}
                  </Button>
                  <Link href="/products" className="block">
                    <Button variant="outline" className="w-full h-11">{t("Continue Shopping")}</Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8">
            <Card className="shadow-sm border-gray-200 overflow-hidden">
              <CardHeader className="bg-white border-b">
                <CardTitle className="text-xl font-semibold text-gray-900">{t("Enter your delivery details")}</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                {missingSize && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>{t("Size required")}</AlertTitle>
                    <AlertDescription className="text-xs">{t("Select a size for each clothing item before placing the order.")}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-base font-semibold text-gray-900">{t("Name")}</Label>{user && (<Link href="/dashboard" className="text-xs text-blue-700 hover:underline">{t("Edit")}</Link>)}</div>{user ? (<Input value={profile?.full_name || ''} readOnly className="bg-gray-50" placeholder={t("Your name")} />) : (<Input value={guestFullName} onChange={(e) => setGuestFullName(e.target.value)} placeholder={t("Your name")} />)}</div>
                <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-base font-semibold text-gray-900">{t("Mobile number")}</Label>{user && (<Link href="/dashboard" className="text-xs text-blue-700 hover:underline">{t("Edit")}</Link>)}</div>{user ? (<Input value={profile?.phone || ''} readOnly className="bg-gray-50" placeholder="01XXXXXXXXX" />) : (<Input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" />)}{!user && !guestPhoneOk && guestPhone.trim() && (<div className="text-xs text-red-600">{t("Enter a valid BD phone (01XXXXXXXXX).")}</div>)}</div>
                <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-base font-semibold text-gray-900">{t("Address")}</Label>{user && (<Link href="/dashboard" className="text-xs text-blue-700 hover:underline">{t("Edit")}</Link>)}</div>{user ? (<Textarea value={(profile as any)?.address || ''} readOnly rows={3} className="bg-gray-50" placeholder={t("Your full delivery address")} />) : (<Textarea value={guestAddress} onChange={(e) => setGuestAddress(e.target.value)} rows={3} placeholder={t("Your full delivery address")} />)}</div>
                {!user && <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={remember} onChange={e => {
                    setRemember(e.target.checked);
                    if (!e.target.checked) try { localStorage.removeItem('guest_checkout'); } catch {}
                  }} />
                  {t("Remember my delivery details on this device")}
                </label>}
                <div className="space-y-2"><Label className="text-base font-semibold text-gray-900">{t("Order note")}</Label><Textarea value={orderNote} onChange={(e) => setOrderNote(e.target.value)} rows={2} placeholder={t("Special instructions (optional)")} /></div>
                <div className="space-y-3"><Label className="text-base font-semibold text-gray-900">{t("Delivery area")}</Label><RadioGroup value={deliveryLocation} onValueChange={(val: 'inside' | 'outside') => setDeliveryLocation(val)} className="grid gap-3"><div onClick={() => setDeliveryLocation('inside')} className={`flex items-center justify-between rounded-xl border p-4 cursor-pointer ${deliveryLocation === 'inside' ? 'border-emerald-500 bg-emerald-50' : 'bg-white'}`}><div className="flex items-center gap-3"><RadioGroupItem value="inside" id="inside" /><Label htmlFor="inside" className="cursor-pointer font-semibold text-gray-900">{t("Inside Dhaka city")}</Label></div><div className="text-lg font-bold text-gray-900">{fmtBDT(SHIPPING_INSIDE_DHAKA)}</div></div><div onClick={() => setDeliveryLocation('outside')} className={`flex items-center justify-between rounded-xl border p-4 cursor-pointer ${deliveryLocation === 'outside' ? 'border-emerald-500 bg-emerald-50' : 'bg-white'}`}><div className="flex items-center gap-3"><RadioGroupItem value="outside" id="outside" /><Label htmlFor="outside" className="cursor-pointer font-semibold text-gray-900">{t("Outside Dhaka city")}</Label></div><div className="text-lg font-bold text-gray-900">{fmtBDT(SHIPPING_OUTSIDE_DHAKA)}</div></div></RadioGroup></div>
                <div className="lg:hidden">{renderPaymentSummaryPanel('mobile')}</div>
              </CardContent>
            </Card>
            <div className="lg:sticky lg:top-24 lg:self-start space-y-4">
              {cartItemsPanel}
              <div className="hidden lg:block">{renderPaymentSummaryPanel('desktop')}</div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
