#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/6ec0e2f33abbff93db86ac3c8a27a0b3a0324c7f6d370cd4a9fec1e90d434452/contract';
import startContract from '../../snapshots/6ec0e2f33abbff93db86ac3c8a27a0b3a0324c7f6d370cd4a9fec1e90d434452/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/928b7e4d5f82f2067bb6c068c401b9afbe0a3cd8ed301059b17f3f89748f5626/contract';
import endContract from '../../snapshots/928b7e4d5f82f2067bb6c068c401b9afbe0a3cd8ed301059b17f3f89748f5626/contract.json' with { type: 'json' };
import { Migration as PostgresMigration } from '@prisma/orm-target-postgres/target/migration';
import { MigrationCLI, placeholder } from '@prisma/orm-postgres/migration';

export default class M extends PostgresMigration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations(): PostgresMigration<Start, End>['operations'] {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'reviews',
        constraint: 'reviews_user_id_product_id_key',
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'orders',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: placeholder('Order.createdAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'orders',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: placeholder('Order.updatedAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'product_tags',
        column: 'added_at',
        type: 'timestamptz(3)',
        using: placeholder('ProductTag.addedAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'products',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: placeholder('Product.createdAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'products',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: placeholder('Product.updatedAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'reviews',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: placeholder('Review.createdAt:convert'),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'users',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: placeholder('User.createdAt:convert'),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
