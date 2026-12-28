export function DefaultThumbnail() {
  return (
    <s-box
      inlineSize="40px"
      blockSize="40px"
      border="base"
      borderRadius="base"
      background="subdued"
      accessibilityVisibility="hidden"
    >
      <s-stack
        inlineSize="100%"
        blockSize="100%"
        alignItems="center"
        justifyContent="center"
      >
        <s-icon type="image" />
      </s-stack>
    </s-box>
  );
}
