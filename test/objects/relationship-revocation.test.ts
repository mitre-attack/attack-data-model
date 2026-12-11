import { describe, expect, it } from 'vitest';
import {
  isValidRelationship,
  relationshipPartialSchema,
  relationshipSchema,
  type RelationshipType,
} from '../../src/schemas/sro/relationship.schema';

// Keep these regression cases independent of the implementation's allowed types.
const revocableTypes = ['x-mitre-tactic', 'x-mitre-matrix', 'x-mitre-data-source'] as const;
const sourceId = '00000000-0000-4000-8000-000000000001';
const targetId = '00000000-0000-4000-8000-000000000002';

const minimalRelationship = {
  id: `relationship--${sourceId}`,
  type: 'relationship',
  spec_version: '2.1',
  created: '2021-01-01T00:00:00.000Z',
  modified: '2021-01-01T00:00:00.000Z',
  object_marking_refs: [`marking-definition--${sourceId}`],
  x_mitre_attack_spec_version: '3.3.0',
  x_mitre_modified_by_ref: 'identity--c78cb6e5-0c4b-4611-8297-d1b8b55e40b5',
};

describe('Same-type revocation relationships', () => {
  describe.each(revocableTypes)('%s', (objectType) => {
    const references = {
      relationship_type: 'revoked-by',
      source_ref: `${objectType}--${sourceId}`,
      target_ref: `${objectType}--${targetId}`,
    };

    it('accepts the relationship type combination', () => {
      expect(isValidRelationship(objectType, 'revoked-by', objectType)).toBe(true);
    });

    it('accepts a full relationship', () => {
      expect(() =>
        relationshipSchema.parse({ ...minimalRelationship, ...references }),
      ).not.toThrow();
    });

    it('accepts a partial relationship', () => {
      expect(relationshipPartialSchema.safeParse(references).success).toBe(true);
    });
  });

  const crossTypePairs = revocableTypes.flatMap((sourceType) =>
    revocableTypes
      .filter((targetType) => targetType !== sourceType)
      .map((targetType) => ({
        sourceType,
        targetType,
      })),
  );

  it.each(crossTypePairs)(
    'rejects $sourceType revoked-by $targetType',
    ({ sourceType, targetType }) => {
      const references = {
        relationship_type: 'revoked-by',
        source_ref: `${sourceType}--${sourceId}`,
        target_ref: `${targetType}--${targetId}`,
      };
      expect(isValidRelationship(sourceType, 'revoked-by', targetType)).toBe(false);
      expect(relationshipSchema.safeParse({ ...minimalRelationship, ...references }).success).toBe(
        false,
      );
      expect(relationshipPartialSchema.safeParse(references).success).toBe(false);
    },
  );

  const otherRelationshipTypes: RelationshipType[] = [
    'uses',
    'mitigates',
    'subtechnique-of',
    'detects',
    'attributed-to',
    'targets',
  ];

  describe.each(revocableTypes)('Other relationships for %s', (objectType) => {
    it.each(otherRelationshipTypes)('does not enable %s endpoints', (relationshipType) => {
      for (const [sourceType, targetType] of [
        [objectType, 'campaign'],
        ['campaign', objectType],
      ] as const) {
        const references = {
          relationship_type: relationshipType,
          source_ref: `${sourceType}--${sourceId}`,
          target_ref: `${targetType}--${targetId}`,
        };
        expect(isValidRelationship(sourceType, relationshipType, targetType)).toBe(false);
        expect(
          relationshipSchema.safeParse({ ...minimalRelationship, ...references }).success,
        ).toBe(false);
        expect(relationshipPartialSchema.safeParse(references).success).toBe(false);
      }
    });
  });
});
