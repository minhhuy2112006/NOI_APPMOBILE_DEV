import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfileContact } from '../src/features/account/profileValidation.ts';
const base={name:'Nguyễn Bảo Khôi',birthday:'02/11/2006',phone:'0987654321',emergencyPhone:'0123456789'};
test('accepts profile and formatted international phone',()=>{assert.equal(validateProfileContact(base),null);assert.equal(validateProfileContact({...base,phone:'+84 987 654 321'}),null)});
test('rejects impossible and future dates',()=>{for(const birthday of ['31/02/2006','29/02/2005','02/13/2006','01/01/2099','2/1/2006'])assert.ok(validateProfileContact({...base,birthday}));assert.equal(validateProfileContact({...base,birthday:'29/02/2004'}),null)});
test('checks emergency phone and empty name',()=>{assert.ok(validateProfileContact({...base,emergencyPhone:'abc'}));assert.ok(validateProfileContact({...base,name:' '}))});
