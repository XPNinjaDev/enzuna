import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthdayPickerField } from '@/components/ui/BirthdayPickerField';
import { FieldLabel, InlineInput, RemoveButton, DashedAddButton } from '@/components/ui/SectionCard';
import { theme } from '@/constants/theme';
import type { ContactRow } from '@/lib/database/contacts';
import type { StoredEmail, StoredPhone } from '@/lib/utils/contact-sync';

type ContactFieldsEditorProps = {
  contact: ContactRow;
  onChange: (next: ContactRow) => void;
  onEditInContacts: () => void;
  onSaveBirthday: (
    value: { day: number; month: number; year: number | null } | null,
  ) => void | Promise<void>;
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
  onChange,
}: {
  items: StoredPhone[];
  onChange: (items: StoredPhone[]) => void;
}) {
  const updateItem = (index: number, field: 'label' | 'value', text: string) => {
    onChange(
      items.map((phone, itemIndex) => {
        if (itemIndex !== index) return phone;
        return field === 'label' ? { ...phone, label: text } : { ...phone, number: text };
      }),
    );
  };

  return (
    <View style={styles.multiBlock}>
      {items.map((item, index) => (
        <View key={`phone-${index}`} style={styles.multiRow}>
          <View style={styles.multiInputs}>
            <InlineInput
              value={item.label}
              onChangeText={(text) => updateItem(index, 'label', text)}
              placeholder="Label"
              style={styles.labelInput}
            />
            <InlineInput
              value={item.number}
              onChangeText={(text) => updateItem(index, 'value', text)}
              placeholder="Phone number"
            />
          </View>
          {items.length > 1 ? (
            <RemoveButton onPress={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
          ) : null}
        </View>
      ))}
      <DashedAddButton label="+ Add phone number" onPress={() => onChange([...items, { label: 'mobile', number: '' }])} />
    </View>
  );
}

function EmailListEditor({
  items,
  onChange,
}: {
  items: StoredEmail[];
  onChange: (items: StoredEmail[]) => void;
}) {
  const updateItem = (index: number, field: 'label' | 'value', text: string) => {
    onChange(
      items.map((email, itemIndex) => {
        if (itemIndex !== index) return email;
        return field === 'label' ? { ...email, label: text } : { ...email, email: text };
      }),
    );
  };

  return (
    <View style={styles.multiBlock}>
      {items.map((item, index) => (
        <View key={`email-${index}`} style={styles.multiRow}>
          <View style={styles.multiInputs}>
            <InlineInput
              value={item.label}
              onChangeText={(text) => updateItem(index, 'label', text)}
              placeholder="Label"
              style={styles.labelInput}
            />
            <InlineInput
              value={item.email}
              onChangeText={(text) => updateItem(index, 'value', text)}
              placeholder="Email address"
            />
          </View>
          {items.length > 1 ? (
            <RemoveButton onPress={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
          ) : null}
        </View>
      ))}
      <DashedAddButton label="+ Add email address" onPress={() => onChange([...items, { label: 'home', email: '' }])} />
    </View>
  );
}

function MultiValueEditor({
  kind,
  items,
  onChange,
}: {
  kind: 'phone' | 'email';
  items: StoredPhone[] | StoredEmail[];
  onChange: (items: StoredPhone[] | StoredEmail[]) => void;
}) {
  if (kind === 'phone') {
    return (
      <PhoneListEditor
        items={items as StoredPhone[]}
        onChange={onChange as (next: StoredPhone[]) => void}
      />
    );
  }

  return (
    <EmailListEditor
      items={items as StoredEmail[]}
      onChange={onChange as (next: StoredEmail[]) => void}
    />
  );
}

export function ContactFieldsEditor({
  contact,
  onChange,
  onEditInContacts,
  onSaveBirthday,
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
          onChange={(phones) =>
            onChange({
              ...contact,
              phones: phones as StoredPhone[],
              phone: (phones as StoredPhone[])[0]?.number ?? null,
            })
          }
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
          onChange={(emails) =>
            onChange({
              ...contact,
              emails: emails as StoredEmail[],
              email: (emails as StoredEmail[])[0]?.email ?? null,
            })
          }
        />
      </FieldLabel>

      <FieldLabel label="Job title">
        <InlineInput
          value={contact.jobTitle ?? ''}
          onChangeText={(text) => onChange({ ...contact, jobTitle: text })}
          placeholder="e.g. Product Manager"
        />
      </FieldLabel>

      <FieldLabel label="Company">
        <InlineInput
          value={contact.company ?? ''}
          onChangeText={(text) => onChange({ ...contact, company: text })}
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
