import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requiresAdvance} from '../lib/cart/payment-policy';

test('only a single electronics unit above 5000 triggers the shipping advance',()=>{
  const line={category:'Projector ', price:5000, quantity:2};
  assert.equal(requiresAdvance([line]),false);
  assert.equal(requiresAdvance([{...line,price:3000},{...line,price:4000}]),false);
  assert.equal(requiresAdvance([{...line,price:5000.01}]),true);
  assert.equal(requiresAdvance([{...line,price:7000,category:'Saree'}]),false);
  assert.equal(requiresAdvance([{...line,price:11000,category:'Smartwatches'},line]),true);
});
