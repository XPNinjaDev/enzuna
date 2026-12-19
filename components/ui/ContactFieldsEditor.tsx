import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { BirthdayPickerField } from '@/components/ui/BirthdayPickerField';
import { useKeyboardScroll } from '@/components/ui/KeyboardAwareScrollView';
import { DashedAddButton, FieldLabel, InlineInput } from '@/components/ui/SectionCard';
import { theme, type PaperPalette } from '@/constants/theme';
import type { ContactRow } from '@/lib/database/contacts';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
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
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.readOnlyRow}>
      <Text style={styles.readOnlyLabel}>{label}</Text>
      <Text style={styles.readOnlyValue}>{value}</Text>
    </View>
  );
}

function GroupedRowInput({
  onFocus,
  style,
  ...props
}: TextInputProps) {
  const { paper } = useTheme();
  const inputRef = useRef<TextInput>(null);
  const keyboardScroll = useKeyboardScroll();

  return (
    <TextInput
      ref={inputRef}
      {...props}
      placeholderTextColor={paper.text.tertiary}
      onFocus={(event) => {
        keyboardScroll?.scrollToFocusedInput(inputRef.current);
        onFocus?.(event);
      }}
      style={style}
    />
  );
}

function InlineRemoveButton({
  accessibilityLabel,
  onPress,
}: {
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.removeCircle, pressed && styles.removeCirclePressed]}>
      <Ionicons name="remove" size={14} color={paper.clay} />
    </Pressable>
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
  const styles = useThemedStyles(createStyles);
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
      {items.length > 0 ? (
        <View style={styles.groupedList}>
          {items.map((item, index) => (
            <View
              key={`phone-${index}`}
              style={[styles.groupedRow, index < items.length - 1 && styles.groupedRowDivider]}
              onTouchStart={() => {
                touchRowRef.current = index;
              }}>
              <GroupedRowInput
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
                style={styles.groupedLabelInput}
              />
              <View style={styles.groupedVerticalDivider} />
              <GroupedRowInput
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
                keyboardType="phone-pad"
                style={styles.groupedValueInput}
              />
              {items.length > 1 && index < committedCount ? (
                <InlineRemoveButton
                  accessibilityLabel={
                    item.number.trim()
                      ? `Remove phone number ${item.number.trim()}`
                      : 'Remove phone number'
                  }
                  onPress={() => {
                    const next = items.filter((_, itemIndex) => itemIndex !== index);
                    onChange(next);
                    onPersist(withPhones(next));
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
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
  const styles = useThemedStyles(createStyles);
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
      {items.length > 0 ? (
        <View style={styles.groupedList}>
          {items.map((item, index) => (
            <View
              key={`email-${index}`}
              style={[styles.groupedRow, index < items.length - 1 && styles.groupedRowDivider]}
              onTouchStart={() => {
                touchRowRef.current = index;
              }}>
              <GroupedRowInput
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
                style={styles.groupedLabelInput}
              />
              <View style={styles.groupedVerticalDivider} />
              <GroupedRowInput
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
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.groupedValueInput}
              />
              {items.length > 1 && index < committedCount ? (
                <InlineRemoveButton
                  accessibilityLabel={
                    item.email.trim()
                      ? `Remove email address ${item.email.trim()}`
                      : 'Remove email address'
                  }
                  onPress={() => {
                    const next = items.filter((_, itemIndex) => itemIndex !== index);
                    onChange(next);
                    onPersist(withEmails(next));
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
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
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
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
            <Ionicons name="open-outline" size={16} color={paper.navy} />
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
            <Ionicons name="open-outline" size={16} color={paper.navy} />
            <Text style={styles.editButtonLabel}>Edit in Contacts</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing[4],
    },
    multiBlock: {
      gap: 10,
    },
    groupedList: {
      backgroundColor: paper.surfaceWarm,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 13,
      overflow: 'hidden',
    },
    groupedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
      paddingLeft: 12,
      paddingRight: 10,
      gap: 10,
    },
    groupedRowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    groupedLabelInput: {
      width: 74,
      paddingVertical: 10,
      paddingHorizontal: 0,
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    groupedVerticalDivider: {
      width: 1,
      height: 18,
      backgroundColor: paper.border,
    },
    groupedValueInput: {
      flex: 1,
      minWidth: 0,
      paddingVertical: 10,
      paddingHorizontal: 0,
      fontSize: 15,
      color: paper.text.primary,
    },
    removeCircle: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.full,
      backgroundColor: paper.claySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeCirclePressed: {
      opacity: 0.65,
    },
    readOnlySection: {
      gap: theme.spacing[3],
      paddingTop: theme.spacing[2],
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
    },
    readOnlySectionTitle: {
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.tertiary,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
    },
    readOnlyRow: {
      gap: theme.spacing[1],
    },
    readOnlyLabel: {
      fontSize: 12,
      color: paper.text.tertiary,
    },
    readOnlyValue: {
      fontSize: 15,
      color: paper.text.primary,
    },
    helperText: {
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
    },
    editButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      alignSelf: 'flex-start',
    },
    editButtonLabel: {
      fontSize: 14,
      color: paper.navy,
      fontWeight: theme.font.weights.medium,
    },
  });
