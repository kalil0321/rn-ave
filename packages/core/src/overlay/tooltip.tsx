import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Pressable,
  TextInput,
  Clipboard,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import type { ExtractedContext, Bounds, ComponentInfo } from '../types';
import { formatSourceLocation } from '../fiber/source';

type AgentType = 'claude-code' | 'cursor' | 'opencode';

interface InfoTooltipProps {
  componentInfo: ExtractedContext;
  bounds: Bounds | null;
  onDismiss: () => void;
  onSendToAgent?: (agentType: AgentType, prompt?: string, contextOverride?: any) => Promise<{ success: boolean; error?: string }>;
  onOpenInEditor?: (sourceOverride?: any) => void;
}

export function InfoTooltip({
  componentInfo,
  bounds,
  onDismiss,
  onSendToAgent,
  onOpenInEditor,
}: InfoTooltipProps) {
  const [prompt, setPrompt] = useState('');
  const [copied, setCopied] = useState(false);
  const [loadingAgent, setLoadingAgent] = useState<AgentType | null>(null);
  
  // Local selection of which component in the hierarchy to inspect
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const { height: screenHeight } = Dimensions.get('window');

  const selectedComponent: ComponentInfo = componentInfo.componentHierarchy[selectedIndex] || {
    name: componentInfo.componentName,
    props: componentInfo.props,
    source: componentInfo.source
  };

  // Smart positioning: top if element is in bottom half, bottom if in top half
  const elementCenterY = bounds ? bounds.y + bounds.height / 2 : screenHeight / 2;
  const isElementInBottomHalf = elementCenterY > screenHeight / 2;
  
  const positionStyle = isElementInBottomHalf
    ? { top: 50 }     // Show at top (below status bar)
    : { bottom: 34 }; // Show at bottom (above home indicator)

  const filePath = selectedComponent.source
    ? formatSourceLocation(selectedComponent.source)
    : null;

  const handleCopyPath = () => {
    if (filePath) {
      try {
        Clipboard.setString(filePath);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (e) {
        // Silent fail
      }
    }
  };

  const handleOpenInEditor = () => {
    console.log(`\n🔧 [rn-ave] Open in Editor pressed for ${selectedComponent.name}`);
    // If we have a source override from selection, we'd pass it here
    // For now the provider uses lastContext.source, so we might need to update the provider
    // or pass the specific source to the callback.
    if (onOpenInEditor) {
      // We pass the selected component's source to the callback if it supports it
      (onOpenInEditor as any)(selectedComponent.source);
    }
  };

  const handleSend = async (agentType: AgentType) => {
    if (!prompt.trim()) {
      Alert.alert('Prompt Required', 'Please enter a prompt describing what you want the AI to do.');
      return;
    }

    if (!onSendToAgent) return;

    setLoadingAgent(agentType);

    try {
      // Use the selected component's info for the agent
      const contextOverride = {
        ...componentInfo,
        componentName: selectedComponent.name,
        props: selectedComponent.props,
        source: selectedComponent.source,
      };

      const result = await onSendToAgent(agentType, prompt.trim(), contextOverride);
      if (!result.success && result.error) {
        Alert.alert('Error', result.error);
      }
    } catch (e) {
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setLoadingAgent(null);
    }
  };

  const isLoading = loadingAgent !== null;

  return (
    <>
      {/* Subtle backdrop */}
      <Pressable style={styles.backdrop} onPress={onDismiss} />
      
      {/* Smart positioned panel */}
      <View style={[styles.tooltip, positionStyle]}>
        <View style={styles.container}>
          {/* Fixed Header */}
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <Text style={styles.componentName} numberOfLines={1}>
                {selectedComponent.name}
              </Text>
            </View>
            
            {/* Open in Editor button */}
            {!!onOpenInEditor && !!selectedComponent.source && (
              <TouchableOpacity
                accessibilityLabel="Open in Editor"
                onPress={handleOpenInEditor}
                style={styles.headerButton}
              >
                <View style={styles.codeIcon}>
                  <Text style={styles.codeIconText}>{'</>'}</Text>
                </View>
              </TouchableOpacity>
            )}
            
            {/* Close button */}
            <TouchableOpacity onPress={onDismiss} style={styles.headerButton}>
              <View style={styles.closeIcon}>
                <View style={[styles.closeIconLine, { transform: [{ rotate: '45deg' }] }]} />
                <View style={[styles.closeIconLine, { transform: [{ rotate: '-45deg' }] }]} />
              </View>
            </TouchableOpacity>
          </View>

          {/* Breadcrumbs / Hierarchy Navigation */}
          <View style={styles.breadcrumbContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.breadcrumbScroll}>
              {componentInfo.componentHierarchy.slice(0, 6).map((item, index) => (
                <React.Fragment key={`${item.name}-${index}`}>
                  {index > 0 && <Text style={styles.breadcrumbSeparator}>›</Text>}
                  <TouchableOpacity 
                    onPress={() => setSelectedIndex(index)}
                    style={[
                      styles.breadcrumbItem,
                      selectedIndex === index && styles.breadcrumbItemActive
                    ]}
                  >
                    <Text style={[
                      styles.breadcrumbText,
                      selectedIndex === index && styles.breadcrumbTextActive,
                      !item.source && styles.breadcrumbTextNoSource
                    ]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </ScrollView>
          </View>

          {/* Scrollable Content */}
          <ScrollView 
            style={styles.scrollContent} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContentContainer}
          >
            {/* Dimensions Row (only for the actual host element) */}
            {bounds && selectedIndex === 0 && (
              <View style={styles.dimensionsRow}>
                <Text style={styles.label}>Size</Text>
                <Text style={styles.dimensionsValue}>
                  {Math.round(bounds.width)} × {Math.round(bounds.height)}
                </Text>
              </View>
            )}

            {/* Box Model Info - compact display of margin/padding (only for selection 0) */}
            {selectedIndex === 0 && componentInfo.boxModel && (
              <View style={styles.boxModelRow}>
                {/* Margin */}
                {(componentInfo.boxModel.margin.top > 0 || 
                  componentInfo.boxModel.margin.right > 0 || 
                  componentInfo.boxModel.margin.bottom > 0 || 
                  componentInfo.boxModel.margin.left > 0) && (
                  <View style={styles.boxModelItem}>
                    <View style={[styles.boxModelColor, { backgroundColor: 'rgba(246, 178, 107, 0.8)' }]} />
                    <Text style={styles.boxModelLabel}>M</Text>
                    <Text style={styles.boxModelValue}>
                      {componentInfo.boxModel.margin.top} {componentInfo.boxModel.margin.right} {componentInfo.boxModel.margin.bottom} {componentInfo.boxModel.margin.left}
                    </Text>
                  </View>
                )}
                {/* Padding */}
                {(componentInfo.boxModel.padding.top > 0 || 
                  componentInfo.boxModel.padding.right > 0 || 
                  componentInfo.boxModel.padding.bottom > 0 || 
                  componentInfo.boxModel.padding.left > 0) && (
                  <View style={styles.boxModelItem}>
                    <View style={[styles.boxModelColor, { backgroundColor: 'rgba(147, 196, 125, 0.8)' }]} />
                    <Text style={styles.boxModelLabel}>P</Text>
                    <Text style={styles.boxModelValue}>
                      {componentInfo.boxModel.padding.top} {componentInfo.boxModel.padding.right} {componentInfo.boxModel.padding.bottom} {componentInfo.boxModel.padding.left}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Source Row */}
            {filePath && (
              <View style={styles.sourceRow}>
                <Text style={styles.label}>Source</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.filePathScroll}
                >
                  <Text style={styles.filePath} numberOfLines={1}>
                    {filePath}
                  </Text>
                </ScrollView>
                <TouchableOpacity style={styles.copyButton} onPress={handleCopyPath}>
                  <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* AI Prompt Section */}
            <View style={styles.divider} />
            <View style={styles.aiSection}>
              <Text style={styles.sectionTitle}>AI Prompt</Text>
              <TextInput
                style={styles.input}
                placeholder={`Tell ${selectedComponent.name} what to do...`}
                placeholderTextColor="#636366"
                value={prompt}
                onChangeText={setPrompt}
                multiline
                numberOfLines={2}
              />
              
              <View style={styles.agentGrid}>
                <TouchableOpacity
                  style={[styles.agentButton, isLoading && styles.agentButtonDisabled]}
                  onPress={() => handleSend('claude-code')}
                  disabled={isLoading}
                >
                  {loadingAgent === 'claude-code' ? (
                    <ActivityIndicator size="small" color="#FF6B35" />
                  ) : (
                    <Text style={styles.agentButtonText}>Claude</Text>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.agentButton, isLoading && styles.agentButtonDisabled]}
                  onPress={() => handleSend('opencode')}
                  disabled={isLoading}
                >
                  {loadingAgent === 'opencode' ? (
                    <ActivityIndicator size="small" color="#10B981" />
                  ) : (
                    <Text style={styles.agentButtonText}>OpenCode</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.08)', // Very subtle backdrop
  },
  tooltip: {
    position: 'absolute',
    left: 8,
    right: 8,
    zIndex: 1000,
  },
  container: {
    backgroundColor: 'rgba(28, 28, 30, 0.95)', // Semi-transparent dark
    borderRadius: 16,
    maxHeight: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  titleContainer: {
    flex: 1,
    minWidth: 0,
  },
  componentName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerButton: {
    padding: 6,
    marginLeft: 8,
  },
  codeIcon: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#0A84FF',
    borderRadius: 6,
  },
  codeIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  closeIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIconLine: {
    position: 'absolute',
    width: 12,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  breadcrumbContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  breadcrumbScroll: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  breadcrumbItem: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  breadcrumbItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  breadcrumbText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
  },
  breadcrumbTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  breadcrumbTextNoSource: {
    opacity: 0.5,
    fontStyle: 'italic',
  },
  breadcrumbSeparator: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 14,
    marginHorizontal: 2,
  },
  scrollContent: {
    maxHeight: 240,
  },
  scrollContentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 12,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dimensionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  dimensionsValue: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  boxModelRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  boxModelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  boxModelColor: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  boxModelLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8E8E93',
  },
  boxModelValue: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  filePathScroll: {
    flex: 1,
    maxWidth: 240,
  },
  filePath: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  copyButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  copyText: {
    fontSize: 11,
    color: '#0A84FF',
    fontWeight: '600',
  },
  aiSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 10,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#FFFFFF',
    minHeight: 50,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  agentGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  agentButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    minHeight: 40,
  },
  agentButtonDisabled: {
    opacity: 0.5,
  },
  agentButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
