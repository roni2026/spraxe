'use client';

import dynamic from 'next/dynamic';
import { useToast } from '@/hooks/use-toast';
import { useCart } from '@/lib/cart/cart-context';
import { useCompare } from '@/lib/compare/compare-context';

const FloatingCartButton = dynamic(() =>
  import('./cart/floating-cart-button').then(module => module.FloatingCartButton)
);
const CompareBar = dynamic(() =>
  import('./compare/compare-bar').then(module => module.CompareBar)
);
const Toaster = dynamic(() => import('./ui/toaster').then(module => module.Toaster));

export function StoreOverlays() {
  const cart = useCart();
  const compare = useCompare();
  const { toasts } = useToast();

  return (
    <>
      {cart.items.length > 0 && <FloatingCartButton />}
      {compare.items.length > 0 && <CompareBar />}
      {toasts.length > 0 && <Toaster />}
    </>
  );
}
