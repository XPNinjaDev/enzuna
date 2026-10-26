import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthdayPickerField } from '@/components/ui/BirthdayPickerField';
import { FieldLabel, InlineInput, RemoveButton, DashedAddButton } from '@/components/ui/SectionCard';
import { theme } from '@/constants/theme';
import type { ContactRow } from '@/lib/database/contacts';
import type { StoredEmail, StoredPhone } from '@/lib/utils/contact-sync';

type ContactFieldsEditorProps = {
  contact: ContactRow;
  onChange: (next: ContactRow) => void;
  onPersist: (next?: ContactRow) => void;
  onEditInContacts: () => void;
  onSaveBirthday: (
    value: { day: number; month: number; year: number | null } | null,
  ) => void | Promise<void>;
  committedPhoneCount: number;
  committedEmailCount: number;
};

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.readOnlyRow}>
      <Text style={styles.readOnlyLabel}>{label}</Text>
      <Text style={styles.readOnlyValue}>{value}</Text>
    </View>
  );
}

function PhoneListEditor({
  items,
  committedCount,
  contact,
  onChange,
  onPersist,
}: {
  items: StoredPhone[];
  committedCount: number;
  contact: ContactRow;
  onChange: (items: StoredPhone[]) => void;
  onPersist: (next?: ContactRow) => void;
}) {
  const [focusNewIndex, setFocusNewIndex] = useState<number | null>(null);
  const touchRowRef = useRef<number | null>(null);
  const focusedRowRef = useRef<number | null>(null);

  const withPhones = (phones: StoredPhone[]): ContactRow => ({
    ...contact,
    phones,
    phone: phones[0]?.number ?? null,
  });

  const updateItem = (index: number, field: 'label' | 'value', text: string) => {
    onChange(
      items.map((phone, itemIndex) => {
        if (itemIndex !== index) return phone;
        return field === 'label' ? { ...phone, label: text } : { ...phone, number: text };
      }),
    );
  };

  const persistAfterBlur = (index: number) => {
    if (focusedRowRef.current === index) focusedRowRef.current = null;
    const snapshot = items;
    requestAnimationFrame(() => {
      const staying = focusedRowRef.current === index || touchRowRef.current === index;
      touchRowRef.current = null;
      if (staying) {
        onPersist();
        return;
      }
      const cleaned = snapshot.filter(
        (item, itemIndex) => itemIndex < committedCount || item.number.trim().length > 0,
      );
      if (cleaned.length !== snapshot.length) {
        onChange(cleaned);
        onPersist(withPhones(cleaned));
        return;
      }
      onPersist();
    });
  };

  return (
    <View style={styles.multiBlock}>
      {items.map((item, index) => (
        <View
          key={`phone-${index}`}
          style={styles.multiRow}
          onTouchStart={() => {
            touchRowRef.current = index;
          }}>
          <View style={styles.multiInputs}>
            <InlineInput
              value={item.label}
              onChangeText={(text) => updateItem(index, 'label', text)}
              onBlur={() => persistAfterBlur(index)}
              onPressIn={() => {
                touchRowRef.current = index;
              }}
              onFocus={() => {
                focusedRowRef.current = index;
              }}
              placeholder="Label"
              style={styles.labelInput}
            />
            <InlineInput
              value={item.number}
              onChangeText={(text) => updateItem(index, 'value', text)}
              onBlur={() => persistAfterBlur(index)}
              onPressIn={() => {
                touchRowRef.current = index;
              }}
              autoFocus={focusNewIndex === index}
              onFocus={() => {
                focusedRowRef.current = index;
                if (focusNewIndex === index) setFocusNewIndex(null);
              }}
              placeholder="Phone number"
            />
          </View>
          {items.length > 1 && index < committedCount ? (
            <RemoveButton
              onPress={() => {
                const next = items.filter((_, itemIndex) => itemIndex !== index);
                onChange(next);
                onPersist(withPhones(next));
              }}
            />
          ) : null}
        </View>
      ))}
      <DashedAddButton
        label="+ Add phone number"
        onPress={() => {
          const next = [...items, { label: 'mobile', number: '' }];
          onChange(next);
          setFocusNewIndex(next.length - 1);
        }}
      />
    </View>
  );
}

function EmailListEditor({
  items,
  committedCount,
  contact,
  onChange,
  onPersist,
}: {
  items: StoredEmail[];
  committedCount: number;
  contact: ContactRow;
  onChange: (items: StoredEmail[]) => void;
  onPersist: (next?: ContactRow) => void;
}) {
  const [focusNewIndex, setFocusNewIndex] = useState<number | null>(null);
  const touchRowRef = useRef<number | null>(null);
  const focusedRowRef = useRef<number | null>(null);

  const withEmails = (emails: StoredEmail[]): ContactRow => ({
    ...contact,
    emails,
    email: emails[0]?.email ?? null,
  });

  const updateItem = (index: number, field: 'label' | 'value', text: string) => {
    onChange(
      items.map((email, itemIndex) => {
        if (itemIndex !== index) return email;
        return field === 'label' ? { ...email, label: text } : { ...email, email: text };
      }),
    );
  };

  const persistAfterBlur = (index: number) => {
    if (focusedRowRef.current === index) focusedRowRef.current = null;
    const snapshot = items;
    requestAnimationFrame(() => {
      const staying = focusedRowRef.current === index || touchRowRef.current === index;
      touchRowRef.current = null;
      if (staying) {
        onPersist();
        return;
      }
      const cleaned = snapshot.filter(
        (item, itemIndex) => itemIndex < committedCount || item.email.trim().length > 0,
      );
      if (cleaned.length !== snapshot.length) {
        onChange(cleaned);
        onPersist(withEmails(cleaned));
        return;
      }
      onPersist();
    });
  };

  return (
    <View style={styles.multiBlock}>
      {items.map((item, index) => (
        <View
          key={`email-${index}`}
          style={styles.multiRow}
          onTouchStart={() => {
            touchRowRef.current = index;
          }}>
          <View style={styles.multiInputs}>
            <InlineInput
              value={item.label}
              onChangeText={(text) => updateItem(index, 'label', text)}
              onBlur={() => persistAfterBlur(index)}
              onPressIn={() => {
                touchRowRef.current = index;
              }}
              onFocus={() => {
                focusedRowRef.current = index;
              }}
              placeholder="Label"
              style={styles.labelInput}
            />
            <InlineInput
              value={item.email}
              onChangeText={(text) => updateItem(index, 'value', text)}
              onBlur={() => persistAfterBlur(index)}
              onPressIn={() => {
                touchRowRef.current = index;
              }}
              autoFocus={focusNewIndex === index}
              onFocus={() => {
                focusedRowRef.current = index;
                if (focusNewIndex === index) setFocusNewIndex(null);
              }}
              placeholder="Email address"
            />
          </View>
          {items.length > 1 && index < committedCount ? (
            <RemoveButton
              onPress={() => {
                const next = items.filter((_, itemIndex) => itemIndex !== index);
                onChange(next);
                onPersist(withEmails(next));
              }}
            />
          ) : null}
        </View>
      ))}
      <DashedAddButton
        label="+ Add email address"
        onPress={() => {
          const next = [...items, { label: 'home', email: '' }];
          onChange(next);
          setFocusNewIndex(next.length - 1);
        }}
      />
    </View>
  );
}

function MultiValueEditor({
  kind,
  items,
  committedCount,
  contact,
  onChange,
  onPersist,
}: {
  kind: 'phone' | 'email';
  items: StoredPhone[] | StoredEmail[];
  committedCount: number;
  contact: ContactRow;
  onChange: (items: StoredPhone[] | StoredEmail[]) => void;
  onPersist: (next?: ContactRow) => void;
}) {
  if (kind === 'phone') {
    return (
      <PhoneListEditor
        items={items as StoredPhone[]}
        committedCount={committedCount}
        contact={contact}
        onChange={onChange as (next: StoredPhone[]) => void}
        onPersist={onPersist}
      />
    );
  }

  return (
    <EmailListEditor
      items={items as StoredEmail[]}
      committedCount={committedCount}
      contact={contact}
      onChange={onChange as (next: StoredEmail[]) => void}
      onPersist={onPersist}
    />
  );
}

export function ContactFieldsEditor({
  contact,
  onChange,
  onPersist,
  onEditInContacts,
  onSaveBirthday,
  committedPhoneCount,
  committedEmailCount,
}: ContactFieldsEditorProps) {
  const hasReadOnlyExtras =
    Boolean(contact.department) ||
    Boolean(contact.nickname) ||
    contact.addresses.length > 0 ||
    contact.urls.length > 0;

  return (
    <View style={styles.container}>
      <FieldLabel label="Phone numbers">
        <MultiValueEditor
          kind="phone"
          items={
            contact.phones.length > 0
              ? contact.phones
              : contact.phone?.trim()
                ? [{ label: 'mobile', number: contact.phone }]
                : []
          }
          committedCount={committedPhoneCount}
          contact={contact}
          onChange={(phones) =>
            onChange({
              ...contact,
              phones: phones as StoredPhone[],
              phone: (phones as StoredPhone[])[0]?.number ?? null,
            })
          }
          onPersist={onPersist}
        />
      </FieldLabel>

      <FieldLabel label="Email addresses">
        <MultiValueEditor
          kind="email"
          items={
            contact.emails.length > 0
              ? contact.emails
              : contact.email?.trim()
                ? [{ label: 'home', email: contact.email }]
                : []
          }
          committedCount={committedEmailCount}
          contact={contact}
          onChange={(emails) =>
            onChange({
              ...contact,
              emails: emails as StoredEmail[],
              email: (emails as StoredEmail[])[0]?.email ?? null,
            })
          }
          onPersist={onPersist}
        />
      </FieldLabel>

      <FieldLabel label="Job title">
        <InlineInput
          value={contact.jobTitle ?? ''}
          onChangeText={(text) => onChange({ ...contact, jobTitle: text })}
          onBlur={() => onPersist()}
          placeholder="e.g. Product Manager"
        />
      </FieldLabel>

      <FieldLabel label="Company">
        <InlineInput
          value={contact.company ?? ''}
          onChangeText={(text) => onChange({ ...contact, company: text })}
          onBlur={() => onPersist()}
          placeholder="e.g. Acme Inc."
        />
      </FieldLabel>

      <FieldLabel label="Birthday">
        <BirthdayPickerField
          day={contact.birthdayDay}
          month={contact.birthdayMonth}
          year={contact.birthdayYear}
          onChange={onSaveBirthday}
          placeholder="Pick birthday"
        />
      </FieldLabel>

      {hasReadOnlyExtras ? (
        <View style={styles.readOnlySection}>
          <Text style={styles.readOnlySectionTitle}>From Contacts</Text>
          {contact.department ? (
            <ReadOnlyRow label="Department" value={contact.department} />
          ) : null}
          {contact.nickname ? <ReadOnlyRow label="Nickname" value={contact.nickname} /> : null}
          {contact.addresses.map((address, index) => (
            <ReadOnlyRow
              key={`address-${index}`}
              label={address.label}
              value={address.formatted}
            />
          ))}
          {contact.urls.map((entry, index) => (
            <Pressable
              key={`url-${index}`}
              onPress={() => Linking.openURL(entry.url).catch(() => undefined)}>
              <ReadOnlyRow label={entry.label} value={entry.url} />
            </Pressable>
          ))}
          <Text style={styles.helperText}>
            Address and website details are synced from Contacts.
          </Text>
          <Pressable style={styles.editButton} onPress={onEditInContacts}>
            <Ionicons name="open-outline" size={16} color={theme.colors.accent} />
            <Text style={styles.editButtonLabel}>Edit in Contacts</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.readOnlySection}>
          <Text style={styles.helperText}>
            Changes to phone numbers, emails, job title, company, and birthday sync with your
            Contacts app.
          </Text>
          <Pressable style={styles.editButton} onPress={onEditInContacts}>
            <Ionicons name="open-outline" size={16} color={theme.colors.accent} />
            <Text style={styles.editButtonLabel}>Edit in Contacts</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: theme.spacing[4],
  },
  multiBlock: {
    gap: theme.spacing[3],
  },
  multiRow: {
    gap: theme.spacing[2],
  },
  multiInputs: {
    gap: theme.spacing[2],
  },
  labelInput: {
    marginBottom: 0,
  },
  readOnlySection: {
    gap: theme.spacing[3],
    paddingTop: theme.spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
  },
  readOnlySectionTitle: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  readOnlyRow: {
    gap: theme.spacing[1],
  },
  readOnlyLabel: {
    fontSize: theme.font.sizes.caption,
    color: theme.colors.text.tertiary,
  },
  readOnlyValue: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  helperText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    lineHeight: 20,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    alignSelf: 'flex-start',
  },
  editButtonLabel: {
    fontSize: theme.font.sizes.subhead,
    color: theme.colors.accent,
    fontWeight: theme.font.weights.medium,
  },
});
