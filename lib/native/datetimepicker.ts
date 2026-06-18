type DateTimePickerComponent = typeof import('@react-native-community/datetimepicker').default;

export function loadDateTimePicker(): DateTimePickerComponent | null {
  try {
    return require('@react-native-community/datetimepicker').default as DateTimePickerComponent;
  } catch {
    return null;
  }
}
